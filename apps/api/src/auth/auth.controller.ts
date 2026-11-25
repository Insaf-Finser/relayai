import {
    Body,
    Controller,
    Get,
    HttpCode,
    HttpStatus,
    Post,
    Req,
    UseGuards,
} from "@nestjs/common";
import { JwtAuthGuard } from "./guards/jwt-auth.guard.js";
import type { AuthenticatedRequest } from "./authenticated-request.js";
import { AuthService } from './auth.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';

@Controller('auth')
export class AuthController {
    constructor(private readonly service:AuthService){}

    @Get("me")
    @UseGuards(JwtAuthGuard)
    getCurrentUser(@Req() request: AuthenticatedRequest) {
        return this.service.getCurrentUser(request.user.userId);
    }

    @Post("register")
    register(@Body() dto:RegisterDto){
        return this.service.register(dto);
    }

    @Post("login")
    @HttpCode(HttpStatus.OK)
    login(@Body() dto:LoginDto){
        return this.service.login(dto);
    }
}
