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
private:
    UPROPERTY(VisibleAnywhere) USpringArmComponent* Boom;
    UPROPERTY(VisibleAnywhere) UCameraComponent* Cam;
    UPROPERTY(VisibleAnywhere) UStaticMeshComponent* Body;
    void MoveForward(float V);
    void MoveRight(float V);
};
