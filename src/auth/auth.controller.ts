import {
	Body,
	Controller,
	Get,
	HttpCode,
	HttpStatus,
	Post,
	Request,
	UseGuards,
	Res,
} from "@nestjs/common";
import { Public } from "./auth.guard";
import { AuthService } from "./auth.service";
import { RegisterDto } from "./dto/register.dto";
import { LoginDto } from "./dto/login.dto";
import { AuthGuard as PassportAuthGuard } from "@nestjs/passport";
import type { Response } from "express";
import { User } from "../entities/user.entity";
import { ApiBearerAuth } from "@nestjs/swagger";

interface AuthenticatedRequest extends Request {
	user: User & { access_token: string };
}

@Controller("auth")
export class AuthController {
	constructor(private authService: AuthService) {}

	@Public()
	@HttpCode(HttpStatus.CREATED)
	@Post("register")
	register(@Body() registerDto: RegisterDto) {
		return this.authService.register(registerDto);
	}

	@Public()
	@HttpCode(HttpStatus.OK)
	@Post("login")
	login(@Body() loginDto: LoginDto) {
		return this.authService.login(loginDto);
	}

	@Get("profile")
	@ApiBearerAuth()
	getProfile(@Request() req: AuthenticatedRequest) {
		return this.authService.getUserByEmail(req.user.email);
	}

	@ApiBearerAuth()
	@HttpCode(HttpStatus.OK)
	@Post("logout")
	logout() {
		return { message: "Logged out successfully" };
	}

	@Public()
	@Get("google")
	@UseGuards(PassportAuthGuard("google"))
	googleLogin() {}

	@Public()
	@Get("google/callback")
	@UseGuards(PassportAuthGuard("google"))
	googleCallback(@Request() req: AuthenticatedRequest, @Res() res: Response) {
		const { access_token } = req.user;
		return res.redirect(
			`${process.env.FRONTEND_URL || "http://localhost:3000"}/auth/callback?token=${access_token}`,
		);
	}

	@Public()
	@Get("apple")
	@UseGuards(PassportAuthGuard("apple"))
	appleLogin() {}

	@Public()
	@Get("apple/callback")
	@UseGuards(PassportAuthGuard("apple"))
	appleCallback(@Request() req: AuthenticatedRequest, @Res() res: Response) {
		const { access_token } = req.user;
		return res.redirect(
			`${process.env.FRONTEND_URL || "http://localhost:3000"}/auth/callback?token=${access_token}`,
		);
	}
}
