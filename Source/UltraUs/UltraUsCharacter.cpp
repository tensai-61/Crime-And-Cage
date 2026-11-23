#include "UltraUsCharacter.h"
#include "Camera/CameraComponent.h"
#include "GameFramework/SpringArmComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Components/InputComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/CapsuleComponent.h"
#include "UObject/ConstructorHelpers.h"
#include "Net/UnrealNetwork.h"

AUltraUsCharacter::AUltraUsCharacter()
{
    bReplicates = true;
    SetReplicateMovement(true);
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

void AUltraUsCharacter::SetupPlayerInputComponent(UInputComponent* Input)
{
    Super::SetupPlayerInputComponent(Input);
    // Eski girdi sistemi: Project Settings > Input'ta MoveForward/MoveRight eksenlerini tanimlayin (W/S, A/D).
    Input->BindAxis("MoveForward", this, &AUltraUsCharacter::MoveForward);
    Input->BindAxis("MoveRight", this, &AUltraUsCharacter::MoveRight);
}

void AUltraUsCharacter::MoveForward(float V) { AddMovementInput(FVector::ForwardVector, V); }
void AUltraUsCharacter::MoveRight(float V) { AddMovementInput(FVector::RightVector, V); }

static constexpr float BaseSpeed = 360.f;

void AUltraUsCharacter::ApplySpeed(float Multiplier)
{
    SpeedMultiplier = Multiplier;
    OnRep_Speed();   // sunucuda da uygula
}

void AUltraUsCharacter::OnRep_Speed() { GetCharacterMovement()->MaxWalkSpeed = BaseSpeed * SpeedMultiplier; }

void AUltraUsCharacter::GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& Out) const
{
    Super::GetLifetimeReplicatedProps(Out);
    DOREPLIFETIME(AUltraUsCharacter, SpeedMultiplier);
}
