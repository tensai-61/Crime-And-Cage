#include "UltraUsCharacter.h"
#include "Camera/CameraComponent.h"
#include "GameFramework/SpringArmComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Components/InputComponent.h"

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
    Boom->bDoCollisionTest = false;
    Cam = CreateDefaultSubobject<UCameraComponent>(TEXT("Cam"));
    Cam->SetupAttachment(Boom);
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
