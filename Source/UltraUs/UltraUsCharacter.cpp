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

AUltraUsCharacter::AUltraUsCharacter()
{
    SetReplicateMovement(true);   // ACharacter zaten replicate olur
    GetCharacterMovement()->MaxWalkSpeed = 360.f;
    GetCharacterMovement()->bOrientRotationToMovement = true;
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

    // Gecici govde: silindir (model sonra)
    static ConstructorHelpers::FObjectFinder<UStaticMesh> Cyl(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
    Body = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Body"));
    Body->SetupAttachment(GetCapsuleComponent());
    Body->SetStaticMesh(Cyl.Object);
    Body->SetRelativeScale3D(FVector(0.7f, 0.7f, 1.8f));
    Body->SetCollisionEnabled(ECollisionEnabled::NoCollision);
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
