#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "UltraUsCharacter.generated.h"

class USpringArmComponent;
class UCameraComponent;
class UStaticMeshComponent;
class UInputAction;
class UInputMappingContext;
struct FInputActionValue;

UCLASS()
class AUltraUsCharacter : public ACharacter
{
    GENERATED_BODY()
public:
    AUltraUsCharacter();
    virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;
    void ApplySpeed(float Multiplier);
    UPROPERTY(ReplicatedUsing=OnRep_Speed) float SpeedMultiplier = 1.f;
    UFUNCTION() void OnRep_Speed();
    virtual void GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const override;
private:
    UPROPERTY(VisibleAnywhere, Category="UltraUs") TObjectPtr<USpringArmComponent> Boom;
    UPROPERTY(VisibleAnywhere, Category="UltraUs") TObjectPtr<UCameraComponent> Cam;
    UPROPERTY(VisibleAnywhere, Category="UltraUs") TObjectPtr<UStaticMeshComponent> Body;
    // Enhanced Input: .uasset yok, ikisi de kodda calisma aninda kurulur
    UPROPERTY(Transient) TObjectPtr<UInputAction> MoveAction;
    UPROPERTY(Transient) TObjectPtr<UInputMappingContext> MoveContext;
    void BuildInput();
    void Move(const FInputActionValue& Value);
};
