# Sesli sohbet (v0.0.5 (4))

- **Taşıma:** WebRTC P2P ses (Opus), sinyal mevcut WebSocket üzerinden (`{t:'rtc'}`). Her oyuncu çifti için bir "genel" bağlantı; horozlar arasında ek "horoz hattı" bağlantısı.
- **ICE:** yalnızca genel STUN (`stun.l.google.com:19302`, `stun.cloudflare.com:3478`). **TURN yok** (ücretli sunucu/anahtar yok).
- **NAT sınırı:** TURN olmadığı için iki taraf da simetrik NAT / sıkı kurumsal güvenlik duvarı / bazı mobil operatör CGNAT arkasındaysa ses bağlanmaz (oyun etkilenmez). Aynı ağdaki (LAN) oyuncular ve çoğu ev ağı sorunsuz bağlanır.
- **Güvenli bağlam:** tarayıcıda mikrofon yalnızca `https://` ya da `http://localhost` üzerinde açılır. Canlı site (Render, https) ve exe'nin kendi hostu (localhost) uygundur; LAN'da başka PC'nin `http://192.168.x.x:8080` adresine tarayıcıyla girince mikrofon açılamaz (dinleme de bağlantı kurulamadığı için çalışmaz).
- **Ağ (mesh):** her oyuncu diğer her oyuncuyla bağlantı kurar (en çok 19). Ses yalnızca dinleyici kümesindeki eşlere gönderildiği için bant genişliği konuşma anında ve yakındaki oyuncu sayısıyla sınırlıdır.

## Kim kimi duyar (sunucu hesaplar: `src/server/voice.ts`)
| Durum | Konuşanı duyanlar |
|---|---|
| Lobi / geri sayım / son | herkes |
| Oyun (yaşayan) | sunucunun görüş kuralıyla şu an GÖRDÜĞÜ yaşayanlar (menfezdeyken kimse; görünmez horozu tavuklar duymaz) + tüm ölüler |
| Toplantı / oylama (yaşayan) | herkes (ölüler dahil) |
| Ölü / atılan (her evre) | yalnızca diğer ölüler |
| Horoz hattı (yaşayan horoz) | diğer horozlar (haritanın her yerinden; ölü horozlar dinler) |
| Ölü horoz | horoz hattında konuşamaz; sesi yalnızca ölülere |

## Güvenlik
1. Sunucu her istemciye **yalnızca kendi** dinleyici kümesini yollar (`{t:'voice', open, team, peers}`); başkalarının kümesini ya da takım bilgisini göndermez.
2. **Gönderen tarafta kapı:** istemci ses izini (`RTCRtpSender.replaceTrack`) yalnızca kümesindeki eşlere bağlar; diğerlerine `null` gider. Değiştirilmiş bir dinleyici istemcisi, dürüst bir gönderenden izin dışı ses alamaz (alıcı tarafta susturmaya güvenilmez).
3. **Sunucuda sinyal yetkisi:** horoz hattı sinyali yalnızca iki horoz arasında iletilir (`canSignal`); tavuk/civciv bu bağlantıyı hiç kuramaz. Sinyal yükü daraltılır (yalnız sdp/ice, boyut sınırı) ve oyuncu başına saniyede 120 mesajla sınırlıdır.
4. Sınır: ses P2P olduğu için konuşan oyuncunun IP adresi bağlandığı eşlere görünür (tüm WebRTC P2P uygulamalarında olduğu gibi).
