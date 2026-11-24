#include "UltraUsCharacter.h"
#include "Camera/CameraComponent.h"
#include "GameFramework/SpringArmComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Components/InputComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/LocalPlayer.h"
#include "EnhancedInputComponent.h"
#include "EnhancedInputSubsystems.h"
#include "InputAction.h"
#include "InputActionValue.h"
#include "InputMappingContext.h"
#include "InputModifiers.h"
#include "InputCoreTypes.h"
#include "Components/StaticMeshComponent.h"
#include "Components/CapsuleComponent.h"
#include "UObject/ConstructorHelpers.h"
#include "Net/UnrealNetwork.h"
#include "GameFramework/PlayerController.h"
#include "Materials/MaterialInterface.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "HAL/IConsoleManager.h"
#include "Misc/PackageName.h"
#include "UltraUsPlayerState.h"

// Model ters/yan duruyorsa PIE'de konsoldan: ultra.CrewmateYaw 90 (ya da 180, -90). Otomatik yon tahminine eklenir.
static TAutoConsoleVariable<float> CVarCrewmateYaw(TEXT("ultra.CrewmateYaw"), 0.f,
    TEXT("Ultra Us: karakter modelinin ek yaw duzeltmesi (derece)."), ECVF_Default);

static const TCHAR* CrewmateMeshPath = TEXT("/Game/Characters/Crewmate/SM_Crewmate.SM_Crewmate");

AUltraUsCharacter::AUltraUsCharacter()
{
    PrimaryActorTick.bCanEverTick = true;   // kozmetik yurume sallanmasi
    SetReplicateMovement(true);   // ACharacter zaten replicate olur
    GetCharacterMovement()->MaxWalkSpeed = 360.f;
    GetCharacterMovement()->bOrientRotationToMovement = true;   // govde hareket yonune doner, kamera mutlak kalir
    GetCharacterMovement()->RotationRate = FRotator(0.f, 720.f, 0.f);
    GetCharacterMovement()->MaxStepHeight = 25.f;   // Skeld modelinde masalara (29 cm) cikilmasin; 10-14 cm zemin farklari gecilir
    CrewmateMesh = TSoftObjectPtr<UStaticMesh>(FSoftObjectPath(CrewmateMeshPath));
    bUseControllerRotationYaw = false;

    Boom = CreateDefaultSubobject<USpringArmComponent>(TEXT("Boom"));
    Boom->SetupAttachment(RootComponent);
    Boom->TargetArmLength = 900.f;                       // omuz ustu / yuksek ucuncu sahis
    Boom->SetRelativeRotation(FRotator(-55.f, 0.f, 0.f));
    Boom->bUsePawnControlRotation = false;
    Boom->SetUsingAbsoluteRotation(true);              // karakter donunce kamera donmesin
    Boom->bDoCollisionTest = false;
    Cam = CreateDefaultSubobject<UCameraComponent>(TEXT("Cam"));
    Cam->SetupAttachment(Boom);

    // Gecici govde: silindir. BeginPlay'de ice aktarilmis model varsa onunla degisir.
    static ConstructorHelpers::FObjectFinder<UStaticMesh> Cyl(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
    static ConstructorHelpers::FObjectFinder<UMaterialInterface> BasicMat(TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
    FallbackColorMaterial = BasicMat.Object;   // "Color" parametreli motor materyali (renk yedegi)
    VisualRoot = CreateDefaultSubobject<USceneComponent>(TEXT("VisualRoot"));
    VisualRoot->SetupAttachment(GetCapsuleComponent());
    Body = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Body"));
    Body->SetupAttachment(VisualRoot);
    PlaceholderMesh = Cyl.Object;
    Body->SetStaticMesh(Cyl.Object);
    Body->SetRelativeScale3D(FVector(0.7f, 0.7f, 1.8f));
    Body->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Body->SetGenerateOverlapEvents(false);
    Body->SetCanEverAffectNavigation(false);
}

void AUltraUsCharacter::BeginPlay()
{
    Super::BeginPlay();
    SetupVisualMesh();
    SetupBodyMaterials();
    RefreshColor();
}

void AUltraUsCharacter::SetupVisualMesh()
{
    UStaticMesh* M = nullptr;
    if (!CrewmateMesh.IsNull() && FPackageName::DoesPackageExist(CrewmateMesh.ToSoftObjectPath().GetLongPackageName()))
        M = CrewmateMesh.LoadSynchronous();
    if (!M)
    {
        UE_LOG(LogTemp, Warning, TEXT("UltraUs: karakter modeli %s yok, silindir kullaniliyor. Editoru yeniden ac (otomatik ice aktarim) ya da ImportAssets.bat (Docs/import-karakter.md)."), *CrewmateMesh.ToString());
        return;
    }
    if (M->IsNaniteEnabled())
        UE_LOG(LogTemp, Warning, TEXT("UltraUs: SM_Crewmate Nanite acik; editoru yeniden ac (otomatik duzeltme)."));
    const FBox B = M->GetBoundingBox();
    const FVector Ext = B.GetSize();
    if (Ext.Z <= UE_KINDA_SMALL_NUMBER) return;
    if (Ext.Z < FMath::Max(Ext.X, Ext.Y))
        UE_LOG(LogTemp, Warning, TEXT("UltraUs: model Z-up degil gibi (boyut %s). Docs/import-karakter.md > Eksen."), *Ext.ToString());

    // Olcek: model boyu VisualHeight (glTF metre, Interchange cm'ye cevirir; boyut ne olursa olsun buradan normalize)
    const float Scale = VisualHeight / float(Ext.Z);
    // Yon tahmini: derinlik ekseninde sirt cantasi tarafi merkezden daha uzakta, on (vizor) tarafi daha yakin.
    const bool bDepthIsX = Ext.X >= Ext.Y;
    const double Lo = bDepthIsX ? B.Min.X : B.Min.Y, Hi = bDepthIsX ? B.Max.X : B.Max.Y;
    const double FrontSign = FMath::Abs(Hi) <= FMath::Abs(Lo) ? 1.0 : -1.0;
    const FVector Front = bDepthIsX ? FVector(FrontSign, 0.0, 0.0) : FVector(0.0, FrontSign, 0.0);
    const float Yaw = float(-FMath::RadiansToDegrees(FMath::Atan2(Front.Y, Front.X))) + CVarCrewmateYaw.GetValueOnGameThread();
    const FRotator Rot(0.f, Yaw, 0.f);

    // Modelin alt-orta noktasi kapsulun tabanina otursun
    const FVector C = B.GetCenter();
    const FVector Pivot(C.X, C.Y, B.Min.Z);
    const float HalfH = GetCapsuleComponent()->GetScaledCapsuleHalfHeight();
    Body->SetStaticMesh(M);
    Body->SetRelativeScale3D(FVector(Scale));
    Body->SetRelativeRotation(Rot);
    Body->SetRelativeLocation(-Rot.RotateVector(Pivot * Scale) + FVector(0.f, 0.f, -HalfH));
    UE_LOG(LogTemp, Log, TEXT("UltraUs: model yuklendi, boyut %s, olcek %.4f, yaw %.0f"), *Ext.ToString(), Scale, Yaw);
}

// Govde slotlari (vizor/cerceve haric) icin MID. Once modelin kendi renk parametresi aranir, yoksa motorun BasicShapeMaterial'i ("Color").
void AUltraUsCharacter::SetupBodyMaterials()
{
    BodyMIDs.Reset();
    BodyColorParams.Reset();
    const TArray<FName> Slots = Body->GetMaterialSlotNames();
    for (int32 i = 0; i < Body->GetNumMaterials(); ++i)
    {
        UMaterialInterface* Mat = Body->GetMaterial(i);
        const FString Id = ((Slots.IsValidIndex(i) ? Slots[i].ToString() : FString()) + TEXT("|") + (Mat ? Mat->GetName() : FString())).ToLower();
        // Slot turu: kaynak GLB'de Body, Backpack (oyuncu rengi), VisorRim (koyu), Visor (cam). Eski adlar da taninir.
        const bool bRim = Id.Contains(TEXT("visorrim")) || Id.Contains(TEXT("pourtour"));
        const bool bVisor = !bRim && (Id.Contains(TEXT("visor")) || Id.Contains(TEXT("ecran")) || Id.Contains(TEXT("glass")));

        FName Param = NAME_None;
        if (Mat)
        {
            TArray<FMaterialParameterInfo> Infos; TArray<FGuid> Ids;
            Mat->GetAllVectorParameterInfo(Infos, Ids);
            static const TCHAR* Preferred[] = { TEXT("BaseColorFactor"), TEXT("Base Color Factor"), TEXT("BaseColor"), TEXT("Base Color"), TEXT("Color"), TEXT("Tint") };
            for (const TCHAR* P : Preferred)
                for (const FMaterialParameterInfo& I : Infos)
                    if (Param.IsNone() && I.Name.ToString().Equals(P, ESearchCase::IgnoreCase)) Param = I.Name;
            for (const FMaterialParameterInfo& I : Infos)   // ornek: "glTF Base Color"
                if (Param.IsNone() && I.Name.ToString().Replace(TEXT(" "), TEXT("")).Contains(TEXT("basecolor"), ESearchCase::IgnoreCase)) Param = I.Name;
            if (Param.IsNone())
            {
                FString Names; for (const FMaterialParameterInfo& I : Infos) Names += I.Name.ToString() + TEXT(", ");
                UE_LOG(LogTemp, Warning, TEXT("UltraUs: '%s' materyalinde renk parametresi yok (mevcut: %s). BasicShapeMaterial kullaniliyor."), *Id, *Names);
            }
        }
        UMaterialInstanceDynamic* MID = nullptr;
        if (!Param.IsNone()) MID = Body->CreateDynamicMaterialInstance(i);
        else if (FallbackColorMaterial) { MID = Body->CreateDynamicMaterialInstance(i, FallbackColorMaterial); Param = TEXT("Color"); }
        if (!MID) continue;
        if (bRim)        MID->SetVectorParameterValue(Param, FLinearColor(0.02f, 0.02f, 0.025f));
        else if (bVisor) MID->SetVectorParameterValue(Param, FLinearColor(0.45f, 0.75f, 0.92f));
        else { BodyMIDs.Add(MID); BodyColorParams.Add(Param); }
    }
    if (Body->GetStaticMesh() && Body->GetStaticMesh() != PlaceholderMesh && Body->GetNumMaterials() < 4)
        UE_LOG(LogTemp, Warning, TEXT("UltraUs: karakter modelinde %d materyal slotu var (beklenen 4). Model parca halinde aktarilmis olabilir; editoru yeniden ac (otomatik yeniden aktarim)."), Body->GetNumMaterials());
    AppliedColor = -2;
}

void AUltraUsCharacter::RefreshColor()
{
    const AUltraUsPlayerState* PS = GetPlayerState<AUltraUsPlayerState>();
    const int32 C = PS ? PS->ColorIndex : 255;
    if (C == AppliedColor) return;
    AppliedColor = C;
    const FLinearColor Col = UltraColors::Get(C);
    for (int32 i = 0; i < BodyMIDs.Num(); ++i)
        if (BodyMIDs[i]) BodyMIDs[i]->SetVectorParameterValue(BodyColorParams[i], Col);
}

void AUltraUsCharacter::OnRep_PlayerState() { Super::OnRep_PlayerState(); RefreshColor(); }
void AUltraUsCharacter::PossessedBy(AController* NewController) { Super::PossessedBy(NewController); RefreshColor(); }

// Iskelet yok: yururken kucuk zipla + yana yatma + one egilme; dururken yumusakca dinlenme pozuna doner. Sadece gorsel, replike edilmez.
void AUltraUsCharacter::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    if (GetNetMode() == NM_DedicatedServer) return;
    if (const AUltraUsPlayerState* PS = GetPlayerState<AUltraUsPlayerState>())
        if (PS->ColorIndex != AppliedColor) RefreshColor();   // OnRep kacirilirsa yedek

    const float MaxSpeed = FMath::Max(GetCharacterMovement()->MaxWalkSpeed, 1.f);
    const float Target = FMath::Clamp(float(GetVelocity().Size2D()) / MaxSpeed, 0.f, 1.f);   // simule edilen kopyalarda da replike hiz
    WalkAlpha = FMath::FInterpTo(WalkAlpha, Target, DeltaSeconds, 8.f);
    if (WalkAlpha > 0.01f) BobPhase = FMath::Fmod(BobPhase + DeltaSeconds * UE_PI * StepsPerSecond * FMath::Max(Target, 0.4f), 2.f * UE_PI);
    else BobPhase = 0.f;
    const float S = FMath::Sin(BobPhase);
    VisualRoot->SetRelativeLocationAndRotation(
        FVector(0.f, 0.f, FMath::Abs(S) * BobHeight * WalkAlpha),
        FRotator(-BobLeanDeg * WalkAlpha, 0.f, S * BobRollDeg * WalkAlpha));
}

void AUltraUsCharacter::BuildInput()
{
    if (MoveAction) return;
    // Tek eylem: Move (Axis2D). X = sag/sol, Y = ileri/geri
    MoveAction = NewObject<UInputAction>(this, FName(TEXT("IA_Move")));
    MoveAction->ValueType = EInputActionValueType::Axis2D;
    MoveContext = NewObject<UInputMappingContext>(this, FName(TEXT("IMC_Default")));

    auto Map = [this](const FKey& Key, bool bSwizzle, bool bNegate)
    {
        FEnhancedActionKeyMapping& M = MoveContext->MapKey(MoveAction, Key);
        if (bSwizzle) M.Modifiers.Add(NewObject<UInputModifierSwizzleAxis>(MoveContext));   // X -> Y (ileri/geri)
        if (bNegate) M.Modifiers.Add(NewObject<UInputModifierNegate>(MoveContext));
    };
    Map(EKeys::W, true, false);     Map(EKeys::Up, true, false);
    Map(EKeys::S, true, true);      Map(EKeys::Down, true, true);
    Map(EKeys::D, false, false);    Map(EKeys::Right, false, false);
    Map(EKeys::A, false, true);     Map(EKeys::Left, false, true);
}

void AUltraUsCharacter::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
    Super::SetupPlayerInputComponent(PlayerInputComponent);
    BuildInput();
    if (const APlayerController* PC = Cast<APlayerController>(GetController()))
        if (UEnhancedInputLocalPlayerSubsystem* Sub = ULocalPlayer::GetSubsystem<UEnhancedInputLocalPlayerSubsystem>(PC->GetLocalPlayer()))
            Sub->AddMappingContext(MoveContext, 0);
    if (UEnhancedInputComponent* EIC = Cast<UEnhancedInputComponent>(PlayerInputComponent))
        EIC->BindAction(MoveAction, ETriggerEvent::Triggered, this, &AUltraUsCharacter::Move);
    else
        UE_LOG(LogTemp, Error, TEXT("UltraUs: EnhancedInputComponent yok. Config/DefaultInput.ini kontrol et."));
}

// Kamera sabit (mutlak donus, yaw 0): ileri = dunya +X, sag = dunya +Y
void AUltraUsCharacter::Move(const FInputActionValue& Value)
{
    const FVector2D V = Value.Get<FVector2D>();
    AddMovementInput(FVector::ForwardVector, V.Y);
    AddMovementInput(FVector::RightVector, V.X);
}

static constexpr float BaseSpeed = 360.f;

void AUltraUsCharacter::ApplySpeed(float Multiplier)
{
    SpeedMultiplier = Multiplier;
    OnRep_Speed();   // sunucuda da uygula
}

void AUltraUsCharacter::OnRep_Speed() { GetCharacterMovement()->MaxWalkSpeed = BaseSpeed * SpeedMultiplier; }

void AUltraUsCharacter::GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const
{
    Super::GetLifetimeReplicatedProps(OutLifetimeProps);
    DOREPLIFETIME(AUltraUsCharacter, SpeedMultiplier);
}
