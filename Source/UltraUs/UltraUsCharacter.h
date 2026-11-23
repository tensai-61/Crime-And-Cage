#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "UltraUsCharacter.generated.h"

class USpringArmComponent;
class UCameraComponent;
class UStaticMeshComponent;

UCLASS()
class AUltraUsCharacter : public ACharacter
{
    GENERATED_BODY()
public:
    AUltraUsCharacter();
    virtual void SetupPlayerInputComponent(UInputComponent* Input) override;
    void ApplySpeed(float Multiplier);
    UPROPERTY(ReplicatedUsing=OnRep_Speed) float SpeedMultiplier = 1.f;
    UFUNCTION() void OnRep_Speed();
    virtual void GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& Out) const override;
private:
    UPROPERTY(VisibleAnywhere) USpringArmComponent* Boom;
    UPROPERTY(VisibleAnywhere) UCameraComponent* Cam;
    UPROPERTY(VisibleAnywhere) UStaticMeshComponent* Body;
    void MoveForward(float V);
    void MoveRight(float V);
};
