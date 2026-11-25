import { Test } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";
import type { AuthenticatedRequest } from "./authenticated-request.js";

describe("AuthController", () => {
  const authService = {
    register: vi.fn(),
    login: vi.fn(),
    getCurrentUser: vi.fn(),
  };

  let controller: AuthController;

  beforeEach(async () => {
    vi.resetAllMocks();

    const module = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: authService }],
    }).compile();

    controller = module.get(AuthController);
  });

  it("passes registration details to AuthService", async () => {
    const dto = {
      name: "Test Customer",
      email: "customer@example.com",
      password: "a-long-test-password",
    };
    const expected = { id: "user-1", email: dto.email };

    authService.register.mockResolvedValue(expected);

    await expect(controller.register(dto)).resolves.toEqual(expected);
    expect(authService.register).toHaveBeenCalledWith(dto);
  });

  it("passes login credentials to AuthService", async () => {
    const dto = {
      email: "customer@example.com",
      password: "a-long-test-password",
    };
    const expected = { accessToken: "test-token" };

    authService.login.mockResolvedValue(expected);

    await expect(controller.login(dto)).resolves.toEqual(expected);
    expect(authService.login).toHaveBeenCalledWith(dto);
  });

    it("returns the authenticated user's profile", async () => {
    const request = {
      user: {
        userId: "user-1",
        role: "CUSTOMER" as const,
      },
    } as AuthenticatedRequest;

    const expected = {
      id: "user-1",
      name: "Test Customer",
      email: "customer@example.com",
      role: "CUSTOMER",
    };

    authService.getCurrentUser.mockResolvedValue(expected);

    await expect(
      controller.getCurrentUser(request),
    ).resolves.toEqual(expected);

    expect(authService.getCurrentUser).toHaveBeenCalledWith("user-1");
  });
});