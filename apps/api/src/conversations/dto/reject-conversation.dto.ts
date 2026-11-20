import { IsString, IsNotEmpty, MaxLength } from "class-validator";

export class RejectConversationDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason!: string;
}