// v0.0.5 (4) sesli sohbet (istemci): WebRTC P2P ses, sinyal mevcut ws uzerinden ({t:'rtc'}). Yalniz genel STUN (TURN yok).
// GUVENLIK: sesimizi YALNIZ sunucunun yolladigi dinleyici kumesindeki eslere gondeririz (replaceTrack(null) disindakilere).
// Takim (horoz) hatti ayri bir baglantidir; sunucu bu hattin sinyalini yalniz iki horoz arasinda iletir.
export type Line = 'open' | 'team';
export interface VoiceAud { on: boolean; peers: number[]; open: number[]; team: number[] }
const ICE: RTCConfiguration = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }] };
interface Peer { id: number; line: Line; pc: RTCPeerConnection; sender: RTCRtpSender | null; audio?: HTMLAudioElement; an?: AnalyserNode; pend: RTCIceCandidateInit[] }

export class Voice {
  aud: VoiceAud = { on: false, peers: [], open: [], team: [] };
  peers = new Map<string, Peer>();
  mic: MediaStream | null = null;
  micOn = false; teamOn = false; ptt: Line | null = null;
  vol = 1; muted = false; deviceId = '';
  blocked = new Set<number>(); // oylamada kisi bazli susturma (yalniz bizde)
  speaking = new Set<number>();
  private ctx: AudioContext | null = null; private myAn: AnalyserNode | null = null; private buf = new Uint8Array(512);
  constructor(private send: (m: unknown) => void, private me: () => number, private onPerm: (ok: boolean) => void = () => {}) {
    setInterval(() => this.levels(), 120);
  }
  private key(line: Line, id: number) { return `${line}:${id}`; }
  /** sunucudan dinleyici kumesi + es listesi */
  setAudience(a: VoiceAud) {
    this.aud = a;
    const want = new Set<string>();
    if (a.on) { for (const id of a.peers) want.add(this.key('open', id)); for (const id of a.team) want.add(this.key('team', id)); }
    for (const [k, p] of this.peers) if (!want.has(k)) this.drop(p);
    for (const k of want) if (!this.peers.has(k)) { const [line, id] = k.split(':'); if (this.me() < +id) this.open(line as Line, +id, true); }
    if (!a.team.length) this.teamOn = false;
    this.gate();
  }
  private open(line: Line, id: number, init: boolean): Peer {
    const pc = new RTCPeerConnection(ICE); const p: Peer = { id, line, pc, sender: null, pend: [] };
    this.peers.set(this.key(line, id), p);
    pc.onicecandidate = e => { if (e.candidate) this.send({ t: 'rtc', to: id, line, d: { ice: e.candidate.toJSON() } }); };
    pc.ontrack = e => this.attach(p, e.streams[0] ?? new MediaStream([e.track]));
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') { this.drop(p); } };
    if (init) {
      p.sender = pc.addTransceiver('audio', { direction: 'sendrecv' }).sender;
      pc.onnegotiationneeded = async () => { try { await pc.setLocalDescription(await pc.createOffer()); this.send({ t: 'rtc', to: id, line, d: { sdp: pc.localDescription } }); } catch (e) { if ((globalThis as { __voiceDebug?: boolean }).__voiceDebug) console.warn('voice offer', (e as Error).message); } };
    }
    this.gateOne(p);
    return p;
  }
  async onSignal(from: number, line: Line, d: { sdp?: RTCSessionDescriptionInit; ice?: RTCIceCandidateInit }) {
    if (!this.aud.on) return;
    if (line === 'team' ? !this.aud.team.includes(from) : !this.aud.peers.includes(from)) return; // takim hatti yalniz kumedeki horozla
    let p = this.peers.get(this.key(line, from));
    try {
      if (d.sdp?.type === 'offer') {
        if (!p) p = this.open(line, from, false);
        await p.pc.setRemoteDescription(d.sdp);
        const tr = p.pc.getTransceivers()[0]; if (tr) { tr.direction = 'sendrecv'; p.sender = tr.sender; }
        await p.pc.setLocalDescription(await p.pc.createAnswer());
        this.send({ t: 'rtc', to: from, line, d: { sdp: p.pc.localDescription } });
        for (const c of p.pend.splice(0)) await p.pc.addIceCandidate(c);
        this.gateOne(p);
      } else if (d.sdp?.type === 'answer' && p) { await p.pc.setRemoteDescription(d.sdp); for (const c of p.pend.splice(0)) await p.pc.addIceCandidate(c); }
      else if (d.ice && p) { if (p.pc.remoteDescription) await p.pc.addIceCandidate(d.ice); else p.pend.push(d.ice); }
    } catch (e) { if ((globalThis as { __voiceDebug?: boolean }).__voiceDebug) console.warn('voice signal', line, from, (e as Error).message); }
  }
  /** v0.0.9 (1): uzak ses iki yoldan calinir: <audio> ogesi VE AudioContext (hoparlore bagli). Tarayici otomatik oynatmayi
   *  engellerse (kullanici hareketi yok) ya da iOS <audio> ogesini susturursa digeri devrede kalir. */
  blockedPlay = false;
  private attach(p: Peer, s: MediaStream) {
    if (!p.audio) { p.audio = new Audio(); p.audio.autoplay = true; (p.audio as HTMLAudioElement & { playsInline: boolean }).playsInline = true; }
    p.audio.srcObject = s;
    void p.audio.play().then(() => { this.blockedPlay = false; this.applyVol(); }, () => { this.blockedPlay = true; this.applyVol(); });
    try {
      const c = this.ac(); const src = c.createMediaStreamSource(s); p.an = c.createAnalyser(); p.an.fftSize = 512; src.connect(p.an);
      const g = c.createGain(); (p as Peer & { gain?: GainNode }).gain = g; g.gain.value = 0; p.an.connect(g); g.connect(c.destination); // yedek yol: yalniz <audio> calamazsa acilir
      if (c.state === 'suspended') void c.resume().catch(() => {});
    } catch { /* yok */ }
    this.applyVol();
  }
  /** kullanici hareketinde cagrilir: askiya alinmis AudioContext ve engellenmis <audio> oynatmalari yeniden denenir */
  unlock() {
    if (this.ctx && this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
    for (const p of this.peers.values()) if (p.audio && p.audio.paused && p.audio.srcObject) void p.audio.play().then(() => { this.blockedPlay = false; }, () => {});
  }
  get micLevel() { return this.myAn ? this.rms(this.myAn) : 0; }
  /** tarayici mikrofonu destekliyor mu (HTTPS / localhost disinda mediaDevices yoktur) */
  static supported() { return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof RTCPeerConnection !== 'undefined'; }
  private drop(p: Peer) { try { p.pc.close(); } catch { /* */ } if (p.audio) { p.audio.srcObject = null; } this.peers.delete(this.key(p.line, p.id)); this.speaking.delete(p.id); }
  private ac() { const c = this.ctx ??= new AudioContext(); if (c.state === 'suspended') void c.resume().catch(() => {}); return c; }
  /** son mikrofon hatasi: '' | 'denied' | 'notfound' | 'busy' | 'unsupported' | 'other' */
  micError = '';
  private micReq: Promise<boolean> | null = null;
  /** mikrofon izni (ilk kez acilinca). v0.0.9 (1): kayitli mikrofon cihazi artik yoksa (USB cikarildi, iOS kimligi degisti)
   *  'exact' kisiti OverconstrainedError verip mikrofonu HIC actirmiyordu -> varsayilan cihazla yeniden denenir.
   *  Ayni anda gelen istekler tek getUserMedia'yi paylasir; AudioContext kullanici hareketinde devam ettirilir. */
  ensureMic(): Promise<boolean> {
    if (this.mic && this.mic.getAudioTracks().some(t => t.readyState === 'live')) return Promise.resolve(true);
    if (this.micReq) return this.micReq;
    this.micReq = this.openMic().finally(() => { this.micReq = null; });
    return this.micReq;
  }
  private async openMic(): Promise<boolean> {
    if (!Voice.supported()) { this.micError = 'unsupported'; this.onPerm(false); return false; }
    const base = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
    try {
      try {
        this.mic = await navigator.mediaDevices.getUserMedia({ audio: { ...base, deviceId: this.deviceId ? { exact: this.deviceId } : undefined }, video: false });
      } catch (e) {
        const n = (e as Error).name;
        if (!this.deviceId || !(n === 'OverconstrainedError' || n === 'NotFoundError')) throw e;
        this.deviceId = '';
        this.mic = await navigator.mediaDevices.getUserMedia({ audio: base, video: false });
      }
      this.micError = '';
      for (const t of this.mic.getAudioTracks()) t.onended = () => { if (this.mic && this.mic.getAudioTracks().every(x => x.readyState === 'ended')) { this.mic = null; this.myAn = null; this.micOn = this.teamOn = false; this.gate(); } };
      try { const c = this.ac(); const src = c.createMediaStreamSource(this.mic); this.myAn = c.createAnalyser(); this.myAn.fftSize = 512; src.connect(this.myAn); } catch { /* */ }
      this.unlock();
      this.onPerm(true); this.gate(); return true;
    } catch (e) {
      const n = (e as Error)?.name ?? '';
      this.micError = n === 'NotAllowedError' || n === 'SecurityError' || n === 'PermissionDeniedError' ? 'denied' : n === 'NotFoundError' || n === 'DevicesNotFoundError' ? 'notfound' : n === 'NotReadableError' || n === 'TrackStartError' ? 'busy' : 'other';
      this.onPerm(false); return false;
    }
  }
  async setDevice(id: string) { this.deviceId = id; if (this.mic) { for (const t of this.mic.getTracks()) t.stop(); this.mic = null; this.myAn = null; await this.ensureMic(); } }
  async toggleMic() { if (!this.micOn && !(await this.ensureMic())) return; this.micOn = !this.micOn; if (this.micOn) this.teamOn = false; this.gate(); }
  async toggleTeam() { if (!this.aud.team.length) return; if (!this.teamOn && !(await this.ensureMic())) return; this.teamOn = !this.teamOn; if (this.teamOn) this.micOn = false; this.gate(); }
  async pushToTalk(line: Line | null) { if (line && !(await this.ensureMic())) return; if (line === 'team' && !this.aud.team.length) return; this.ptt = line; this.gate(); }
  /** hangi hatta konusuyoruz: takim hatti aciksa genel hat kapali (horoz sohbeti yakindakilere sizmaz) */
  private talking(): Line | null { if (this.ptt) return this.ptt; if (this.teamOn) return 'team'; if (this.micOn) return 'open'; return null; }
  private allowed(p: Peer) { const t = this.talking(); return !!this.mic && t === p.line && (p.line === 'open' ? this.aud.open : this.aud.team).includes(p.id); }
  private gateOne(p: Peer) { if (!p.sender) return; const tr = this.allowed(p) ? this.mic!.getAudioTracks()[0] ?? null : null; if (p.sender.track !== tr) void p.sender.replaceTrack(tr).catch(() => {}); }
  gate() { for (const p of this.peers.values()) this.gateOne(p); }
  /** su an sesimizi duyabilen var mi (kendi konusma isaretimiz) */
  sendingTo(): number { let n = 0; for (const p of this.peers.values()) if (this.allowed(p)) n++; return n; }
  setVolume(v: number, muted: boolean) { this.vol = Math.max(0, Math.min(1, v)); this.muted = muted; this.applyVol(); }
  toggleBlock(id: number) { if (this.blocked.has(id)) this.blocked.delete(id); else this.blocked.add(id); this.applyVol(); }
  private applyVol() { for (const p of this.peers.values()) { const v = this.muted || this.blocked.has(p.id) ? 0 : this.vol; if (p.audio) { p.audio.volume = v; p.audio.muted = v === 0; } const g = (p as Peer & { gain?: GainNode }).gain; if (g) g.gain.value = this.blockedPlay || p.audio?.paused ? v : 0; } }
  private rms(an: AnalyserNode) { an.getByteTimeDomainData(this.buf); let s = 0; for (let i = 0; i < this.buf.length; i++) { const v = (this.buf[i] - 128) / 128; s += v * v; } return Math.sqrt(s / this.buf.length); }
  private levels() {
    const sp = new Set<number>();
    for (const p of this.peers.values()) if (p.an && !this.blocked.has(p.id) && this.rms(p.an) > 0.02) sp.add(p.id);
    if (this.myAn && this.talking() && this.sendingTo() > 0 && this.rms(this.myAn) > 0.02) sp.add(this.me());
    this.speaking = sp;
  }
  reset() { for (const p of [...this.peers.values()]) this.drop(p); this.aud = { on: false, peers: [], open: [], team: [] }; this.micOn = this.teamOn = false; this.ptt = null; this.blocked.clear(); }
}
