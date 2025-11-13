import {
	IsEmail,
	IsString,
	IsNotEmpty,
	MinLength,
	Matches,
} from "class-validator";

export class RegisterDto {
	@IsNotEmpty({ message: "Name is required" })
	@IsString()
	name: string;

	@IsNotEmpty({ message: "Email is required" })
	@IsEmail({}, { message: "Invalid email format" })
	email: string;

	@IsNotEmpty({ message: "Password is required" })
	@IsString()
	@MinLength(8, { message: "Password must be at least 8 characters long" })
	@Matches(/^(?=.*[A-Z])(?=.*\d)/, {
		message:
			"Password must contain at least one uppercase letter and one number",
	})
	password: string;
}
