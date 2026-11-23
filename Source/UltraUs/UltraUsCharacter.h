#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "UltraUsCharacter.generated.h"

class USpringArmComponent;
class UCameraComponent;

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
    void MoveForward(float V);
    void MoveRight(float V);
};
