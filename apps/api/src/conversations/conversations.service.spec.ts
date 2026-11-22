
import { Test, TestingModule } from "@nestjs/testing";
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { ConversationsService } from "./conversations.service.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { ConversationsGateway } from "./conversations.gateway.js";
import { AiService } from "../ai/ai.service.js";
import { KnowledgeBaseService } from "../knowledge-base/knowledge-base.service.js";

describe("ConversationsService", () => {
  let service: ConversationsService;
  let prisma: {
    conversation: {
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      findUniqueOrThrow: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
      count: ReturnType<typeof vi.fn>;
    };
    message: {
      create: ReturnType<typeof vi.fn>;
    };
    $transaction: ReturnType<typeof vi.fn>;
  };
  let tx: {
    $queryRaw: ReturnType<typeof vi.fn>;
    conversation: {
      count: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      findUniqueOrThrow: ReturnType<typeof vi.fn>;
    };
  };
  let aiService: {
    summarizeTicket: ReturnType<typeof vi.fn>;
    generateConversationFirstReply: ReturnType<typeof vi.fn>;
    generateConversationSuggestions: ReturnType<typeof vi.fn>;
  };

  let knowledgeBaseService: {
    retrieveRelevantContext: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    tx = {
      $queryRaw: vi.fn(),
      conversation: {
        count: vi.fn(),
        updateMany: vi.fn(),
        findUnique: vi.fn(),
        findUniqueOrThrow: vi.fn(),
      },
    };

    prisma = {
      conversation: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        findUniqueOrThrow: vi.fn(),
        create: vi.fn(),
        updateMany: vi.fn(),
        count: vi.fn(),
      },
      message: {
        create: vi.fn(),
      },
      $transaction: vi.fn(
        async (callback: (transaction: typeof tx) => unknown) =>
          callback(tx),
      ),
    };

    aiService = {
      summarizeTicket: vi.fn(),
      generateConversationFirstReply: vi.fn(),
      generateConversationSuggestions: vi.fn(),
    };

    knowledgeBaseService = {
      retrieveRelevantContext: vi.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConversationsService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: ConversationsGateway,
          useValue: { emitNewMessage: vi.fn() },
        },
        { provide: AiService, useValue: aiService },
        {
          provide: KnowledgeBaseService,
          useValue: knowledgeBaseService,
        },
      ],
    }).compile();

    service = module.get(ConversationsService);
  });

  it("rejects customers from the unassigned queue", async () => {
    await expect(
      service.findUnassigned("customer-1", "CUSTOMER"),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(prisma.conversation.findMany).not.toHaveBeenCalled();
  });

  it("returns only open, unassigned conversations to agents", async () => {
    prisma.conversation.findMany.mockResolvedValue([]);

    await service.findUnassigned("agent-1", "AGENT");

    expect(prisma.conversation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          assignedAgentId: null,
          status: "OPEN",
        },
      }),
    );
  });

  it("rejects customers attempting to claim conversations", async () => {
    await expect(
      service.claimConversation(
        "conversation-1",
        "customer-1",
        "CUSTOMER",
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("rejects a claim when the agent already has three active conversations", async () => {
    tx.$queryRaw.mockResolvedValue([{ id: "agent-1" }]);
    tx.conversation.count.mockResolvedValue(3);

    await expect(
      service.claimConversation(
        "conversation-4",
        "agent-1",
        "AGENT",
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.conversation.updateMany).not.toHaveBeenCalled();
  });

  it("claims a conversation when the agent has capacity", async () => {
    tx.$queryRaw.mockResolvedValue([{ id: "agent-1" }]);
    tx.conversation.count.mockResolvedValue(2);
    tx.conversation.updateMany.mockResolvedValue({ count: 1 });

    const claimedConversation = {
      id: "conversation-3",
      assignedAgentId: "agent-1",
      status: "IN_PROGRESS",
    };

    tx.conversation.findUniqueOrThrow.mockResolvedValue(
      claimedConversation,
    );

    await expect(
      service.claimConversation(
        "conversation-3",
        "agent-1",
        "AGENT",
      ),
    ).resolves.toEqual(claimedConversation);

    expect(tx.conversation.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: "conversation-3",
          assignedAgentId: null,
          status: "OPEN",
        },
        data: {
          assignedAgentId: "agent-1",
          status: "IN_PROGRESS",
        },
      }),
    );
  });

  it("rejects a claim when another agent already claimed the conversation", async () => {
    tx.$queryRaw.mockResolvedValue([{ id: "agent-1" }]);
    tx.conversation.count.mockResolvedValue(1);
    tx.conversation.updateMany.mockResolvedValue({ count: 0 });
    tx.conversation.findUnique.mockResolvedValue({
      id: "conversation-1",
    });

    await expect(
      service.claimConversation(
        "conversation-1",
        "agent-1",
        "AGENT",
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  describe("updateStatus", () => {
    const conversation = {
      id: "conversation-1",
      status: "IN_PROGRESS",
      assignedAgentId: "agent-1",
    };

    it("allows an administrator to reopen a resolved conversation and clears the reopening request", async () => {
      const resolvedConversation = {
        ...conversation,
        status: "RESOLVED",
        reopenRequestedAt: new Date(),
        reopenRequestMessage: "My issue is still unresolved.",
      };

      const reopened = {
        ...resolvedConversation,
        status: "OPEN",
        reopenRequestedAt: null,
        reopenRequestMessage: null,
      };

      prisma.conversation.findUnique
        .mockResolvedValueOnce(resolvedConversation)
        .mockResolvedValueOnce(reopened);

      prisma.conversation.updateMany.mockResolvedValue({ count: 1 });

      await expect(
        service.updateStatus(
          "conversation-1",
          "admin-1",
          "ADMIN",
          "OPEN",
        ),
      ).resolves.toEqual(reopened);

      expect(prisma.conversation.updateMany).toHaveBeenCalledWith({
        where: {
          id: "conversation-1",
          status: "RESOLVED",
        },
        data: {
          status: "OPEN",
          reopenRequestedAt: null,
          reopenRequestMessage: null,
        },
      });
    });

    it("does not clear reopening fields when resolving a conversation", async () => {
      const conversationWithRequest = {
        ...conversation,
        reopenRequestedAt: new Date(),
        reopenRequestMessage: "Previous reopening request",
      };

      prisma.conversation.findUnique.mockResolvedValue(
        conversationWithRequest,
      );

      prisma.conversation.updateMany.mockResolvedValue({ count: 1 });

      await service.updateStatus(
        "conversation-1",
        "agent-1",
        "AGENT",
        "RESOLVED",
      );

      expect(prisma.conversation.updateMany).toHaveBeenCalledWith({
        where: {
          id: "conversation-1",
          status: "IN_PROGRESS",
          assignedAgentId: "agent-1",
        },
        data: {
          status: "RESOLVED",
        },
      });
    });

    it("allows an administrator to reopen a resolved conversation", async () => {
      const resolvedConversation = {
        ...conversation,
        status: "RESOLVED",
      };

      const reopened = {
        ...resolvedConversation,
        status: "OPEN",
      };

      prisma.conversation.findUnique
        .mockResolvedValueOnce(resolvedConversation)
        .mockResolvedValueOnce(reopened);

      prisma.conversation.updateMany.mockResolvedValue({ count: 1 });

      await expect(
        service.updateStatus(
          "conversation-1",
          "admin-1",
          "ADMIN",
          "OPEN",
        ),
      ).resolves.toEqual(reopened);

      expect(prisma.conversation.updateMany).toHaveBeenCalledWith({
        where: {
          id: "conversation-1",
          status: "RESOLVED",
        },
        data: {
          status: "OPEN",
          reopenRequestedAt: null,
          reopenRequestMessage: null,
        },
      });
    });

    it("prevents customers from changing conversation status", async () => {
      prisma.conversation.findUnique.mockResolvedValue(conversation);

      await expect(
        service.updateStatus(
          "conversation-1",
          "customer-1",
          "CUSTOMER",
          "RESOLVED",
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(prisma.conversation.updateMany).not.toHaveBeenCalled();
    });

    it("prevents unassigned agents from changing conversation status", async () => {
      prisma.conversation.findUnique.mockResolvedValue({
        ...conversation,
        assignedAgentId: null,
      });

      await expect(
        service.updateStatus(
          "conversation-1",
          "agent-2",
          "AGENT",
          "RESOLVED",
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(prisma.conversation.updateMany).not.toHaveBeenCalled();
    });

    it("rejects invalid status transitions", async () => {
      prisma.conversation.findUnique.mockResolvedValue({
        ...conversation,
        status: "OPEN",
      });

      await expect(
        service.updateStatus(
          "conversation-1",
          "agent-1",
          "AGENT",
          "OPEN",
        ),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(prisma.conversation.updateMany).not.toHaveBeenCalled();
    });

    it("rejects a status update when another request changes the status first", async () => {
      prisma.conversation.findUnique.mockResolvedValue(conversation);
      prisma.conversation.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.updateStatus(
          "conversation-1",
          "agent-1",
          "AGENT",
          "RESOLVED",
        ),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it("returns not found for a nonexistent conversation", async () => {
      prisma.conversation.findUnique.mockResolvedValue(null);

      await expect(
        service.updateStatus(
          "missing-conversation",
          "admin-1",
          "ADMIN",
          "RESOLVED",
        ),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(prisma.conversation.updateMany).not.toHaveBeenCalled();
    });

    it("rejects an unchanged status", async () => {
      prisma.conversation.findUnique.mockResolvedValue(conversation);

      await expect(
        service.updateStatus(
          "conversation-1",
          "agent-1",
          "AGENT",
          "IN_PROGRESS",
        ),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(prisma.conversation.updateMany).not.toHaveBeenCalled();
    });
  });

    describe("rejectConversation", () => {
    const openConversation = {
      id: "conversation-1",
      status: "OPEN",
      assignedAgentId: null,
    };

    const reason = "This request is unrelated to customer support.";

    it("allows an administrator to reject an open conversation with a reason", async () => {
      const rejected = {
        ...openConversation,
        status: "REJECTED",
        rejectionReason: reason,
        rejectedById: "admin-1",
        rejectedAt: expect.any(Date),
      };

      prisma.conversation.findUnique
        .mockResolvedValueOnce(openConversation)
        .mockResolvedValueOnce(rejected);

      prisma.conversation.updateMany.mockResolvedValue({ count: 1 });

      await expect(
        service.rejectConversation(
          "conversation-1",
          "admin-1",
          "ADMIN",
          reason,
        ),
      ).resolves.toEqual(rejected);

      expect(prisma.conversation.updateMany).toHaveBeenCalledWith({
        where: {
          id: "conversation-1",
          status: "OPEN",
        },
        data: {
          status: "REJECTED",
          rejectionReason: reason,
          rejectedById: "admin-1",
          rejectedAt: expect.any(Date),
        },
      });
    });

    it("allows an administrator to reject an in-progress conversation", async () => {
      prisma.conversation.findUnique
        .mockResolvedValueOnce({
          ...openConversation,
          status: "IN_PROGRESS",
          assignedAgentId: "agent-1",
        })
        .mockResolvedValueOnce({ id: "conversation-1", status: "REJECTED" });

      prisma.conversation.updateMany.mockResolvedValue({ count: 1 });

      await service.rejectConversation(
        "conversation-1",
        "admin-1",
        "ADMIN",
        reason,
      );

      expect(prisma.conversation.updateMany).toHaveBeenCalledWith({
        where: {
          id: "conversation-1",
          status: "IN_PROGRESS",
        },
        data: expect.objectContaining({
          status: "REJECTED",
          rejectionReason: reason,
          rejectedById: "admin-1",
        }),
      });
    });

    it("prevents customers and agents from rejecting conversations", async () => {
      await expect(
        service.rejectConversation(
          "conversation-1",
          "customer-1",
          "CUSTOMER",
          reason,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);

      await expect(
        service.rejectConversation(
          "conversation-1",
          "agent-1",
          "AGENT",
          reason,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(prisma.conversation.findUnique).not.toHaveBeenCalled();
      expect(prisma.conversation.updateMany).not.toHaveBeenCalled();
    });

    it("returns not found for a nonexistent conversation", async () => {
      prisma.conversation.findUnique.mockResolvedValue(null);

      await expect(
        service.rejectConversation(
          "missing-conversation",
          "admin-1",
          "ADMIN",
          reason,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(prisma.conversation.updateMany).not.toHaveBeenCalled();
    });

    it("rejects conversations that are already resolved", async () => {
      prisma.conversation.findUnique.mockResolvedValue({
        ...openConversation,
        status: "RESOLVED",
      });

      await expect(
        service.rejectConversation(
          "conversation-1",
          "admin-1",
          "ADMIN",
          reason,
        ),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(prisma.conversation.updateMany).not.toHaveBeenCalled();
    });

    it("rejects conversations that are already rejected", async () => {
      prisma.conversation.findUnique.mockResolvedValue({
        ...openConversation,
        status: "REJECTED",
      });

      await expect(
        service.rejectConversation(
          "conversation-1",
          "admin-1",
          "ADMIN",
          reason,
        ),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(prisma.conversation.updateMany).not.toHaveBeenCalled();
    });

    it("rejects an empty reason", async () => {
      await expect(
        service.rejectConversation(
          "conversation-1",
          "admin-1",
          "ADMIN",
          "   ",
        ),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(prisma.conversation.findUnique).not.toHaveBeenCalled();
    });

    it("rejects a concurrent status change", async () => {
      prisma.conversation.findUnique.mockResolvedValue(openConversation);
      prisma.conversation.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.rejectConversation(
          "conversation-1",
          "admin-1",
          "ADMIN",
          reason,
        ),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

    describe("assignConversation", () => {
    const openConversation = {
      id: "conversation-1",
      status: "OPEN",
      assignedAgentId: null,
    };

    it("allows an admin to assign an unassigned conversation", async () => {
      tx.$queryRaw.mockResolvedValue([{ id: "agent-1" }]);
      tx.conversation.findUnique.mockResolvedValue(openConversation);
      tx.conversation.count.mockResolvedValue(1);
      tx.conversation.updateMany.mockResolvedValue({ count: 1 });

      const assigned = {
        ...openConversation,
        status: "IN_PROGRESS",
        assignedAgentId: "agent-1",
      };

      tx.conversation.findUniqueOrThrow.mockResolvedValue(assigned);

      await expect(
        service.assignConversation(
          "conversation-1",
          "agent-1",
          "ADMIN",
        ),
      ).resolves.toEqual(assigned);

      expect(tx.conversation.updateMany).toHaveBeenCalledWith({
        where: {
          id: "conversation-1",
          assignedAgentId: null,
          status: "OPEN",
        },
        data: {
          assignedAgentId: "agent-1",
          status: "IN_PROGRESS",
        },
      });
    });

    it("rejects non-admin assignment attempts", async () => {
      await expect(
        service.assignConversation(
          "conversation-1",
          "agent-1",
          "AGENT",
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it("rejects a user who is not an agent", async () => {
      tx.$queryRaw.mockResolvedValue([]);

      await expect(
        service.assignConversation(
          "conversation-1",
          "customer-1",
          "ADMIN",
        ),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(tx.conversation.updateMany).not.toHaveBeenCalled();
    });

    it("rejects assignment when the target agent has three active conversations", async () => {
      tx.$queryRaw.mockResolvedValue([{ id: "agent-1" }]);
      tx.conversation.findUnique.mockResolvedValue(openConversation);
      tx.conversation.count.mockResolvedValue(3);

      await expect(
        service.assignConversation(
          "conversation-1",
          "agent-1",
          "ADMIN",
        ),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(tx.conversation.updateMany).not.toHaveBeenCalled();
    });

    it("rejects assignment of resolved conversations", async () => {
      tx.$queryRaw.mockResolvedValue([{ id: "agent-1" }]);
      tx.conversation.findUnique.mockResolvedValue({
        ...openConversation,
        status: "RESOLVED",
      });

      await expect(
        service.assignConversation(
          "conversation-1",
          "agent-1",
          "ADMIN",
        ),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(tx.conversation.updateMany).not.toHaveBeenCalled();
    });

    it("rejects assignment of rejected conversations", async () => {
      tx.$queryRaw.mockResolvedValue([{ id: "agent-1" }]);
      tx.conversation.findUnique.mockResolvedValue({
        ...openConversation,
        status: "REJECTED",
      });

      await expect(
        service.assignConversation(
          "conversation-1",
          "agent-1",
          "ADMIN",
        ),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(tx.conversation.updateMany).not.toHaveBeenCalled();
    });

    it("rejects assigning a conversation to its existing agent", async () => {
      tx.$queryRaw.mockResolvedValue([{ id: "agent-1" }]);
      tx.conversation.findUnique.mockResolvedValue({
        ...openConversation,
        status: "IN_PROGRESS",
        assignedAgentId: "agent-1",
      });

      await expect(
        service.assignConversation(
          "conversation-1",
          "agent-1",
          "ADMIN",
        ),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(tx.conversation.updateMany).not.toHaveBeenCalled();
    });

    it("rejects assignment if the conversation changes concurrently", async () => {
      tx.$queryRaw.mockResolvedValue([{ id: "agent-1" }]);
      tx.conversation.findUnique.mockResolvedValue(openConversation);
      tx.conversation.count.mockResolvedValue(1);
      tx.conversation.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.assignConversation(
          "conversation-1",
          "agent-1",
          "ADMIN",
        ),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe("summarizeConversation", () => {
    const conversation = {
      id: "conversation-1",
      subject: "Cannot access my account",
      description: "I cannot sign in after resetting my password.",
      status: "OPEN",
      customerId: "customer-1",
      assignedAgentId: null,
      messages: [
        {
          content: "I already tried resetting it twice.",
          sender: {
            name: "Customer One",
            role: "CUSTOMER",
          },
        },
        {
          content: "What error do you see?",
          sender: {
            name: "Agent One",
            role: "AGENT",
          },
        },
      ],
    };

    it("allows an admin to summarize an unclaimed conversation", async () => {
      prisma.conversation.findUnique.mockResolvedValue(conversation);
      aiService.summarizeTicket.mockResolvedValue(
        "The customer cannot access their account after resetting the password.",
      );

      await expect(
        service.summarizeConversation(
          "conversation-1",
          "admin-1",
          "ADMIN",
        ),
      ).resolves.toBe(
        "The customer cannot access their account after resetting the password.",
      );

      expect(aiService.summarizeTicket).toHaveBeenCalledWith(
        conversation.subject,
        expect.stringContaining(conversation.description),
      );

      expect(aiService.summarizeTicket).toHaveBeenCalledWith(
        conversation.subject,
        expect.stringContaining(
          "CUSTOMER (Customer One): I already tried resetting it twice.",
        ),
      );

      expect(aiService.summarizeTicket).toHaveBeenCalledWith(
        conversation.subject,
        expect.stringContaining(
          "AGENT (Agent One): What error do you see?",
        ),
      );
    });

    it("allows an admin to summarize an unclaimed conversation with no messages", async () => {
      prisma.conversation.findUnique.mockResolvedValue({
        ...conversation,
        messages: [],
      });

      aiService.summarizeTicket.mockResolvedValue(
        "The customer cannot sign in after resetting their password.",
      );

      await service.summarizeConversation(
        "conversation-1",
        "admin-1",
        "ADMIN",
      );

      expect(aiService.summarizeTicket).toHaveBeenCalledWith(
        conversation.subject,
        expect.stringContaining("No messages have been exchanged yet."),
      );
    });

    it("allows the assigned agent to summarize a conversation", async () => {
      prisma.conversation.findUnique.mockResolvedValue({
        ...conversation,
        status: "IN_PROGRESS",
        assignedAgentId: "agent-1",
      });

      aiService.summarizeTicket.mockResolvedValue("Summary");

      await expect(
        service.summarizeConversation(
          "conversation-1",
          "agent-1",
          "AGENT",
        ),
      ).resolves.toBe("Summary");
    });

    it("rejects an agent who is not assigned to the conversation", async () => {
      prisma.conversation.findUnique.mockResolvedValue({
        ...conversation,
        status: "IN_PROGRESS",
        assignedAgentId: "another-agent",
      });

      await expect(
        service.summarizeConversation(
          "conversation-1",
          "agent-1",
          "AGENT",
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(aiService.summarizeTicket).not.toHaveBeenCalled();
    });

    it("rejects customers from generating summaries", async () => {
      await expect(
        service.summarizeConversation(
          "conversation-1",
          "customer-1",
          "CUSTOMER",
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(prisma.conversation.findUnique).not.toHaveBeenCalled();
      expect(aiService.summarizeTicket).not.toHaveBeenCalled();
    });

    it("throws NotFoundException when the conversation does not exist", async () => {
      prisma.conversation.findUnique.mockResolvedValue(null);

      await expect(
        service.summarizeConversation(
          "missing-conversation",
          "admin-1",
          "ADMIN",
        ),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(aiService.summarizeTicket).not.toHaveBeenCalled();
    });

    it("rejects summaries for resolved conversations", async () => {
      prisma.conversation.findUnique.mockResolvedValue({
        ...conversation,
        status: "RESOLVED",
      });

      await expect(
        service.summarizeConversation(
          "conversation-1",
          "admin-1",
          "ADMIN",
        ),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(aiService.summarizeTicket).not.toHaveBeenCalled();
    });

    it("rejects summaries for rejected conversations", async () => {
      prisma.conversation.findUnique.mockResolvedValue({
        ...conversation,
        status: "REJECTED",
      });

      await expect(
        service.summarizeConversation(
          "conversation-1",
          "admin-1",
          "ADMIN",
        ),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(aiService.summarizeTicket).not.toHaveBeenCalled();
    });

    it("propagates errors from the AI service", async () => {
      prisma.conversation.findUnique.mockResolvedValue(conversation);
      aiService.summarizeTicket.mockRejectedValue(
        new Error("AI service unavailable"),
      );

      await expect(
        service.summarizeConversation(
          "conversation-1",
          "admin-1",
          "ADMIN",
        ),
      ).rejects.toThrow("AI service unavailable");
    });
  });

  describe("createMessage", () => {
    const dto = {
      content: "I need help with my account.",
    };

    const inProgressConversation = {
      id: "conversation-1",
      customerId: "customer-1",
      assignedAgentId: "agent-1",
      status: "IN_PROGRESS",
    };

    it("allows the conversation owner to send a message", async () => {
      prisma.conversation.findUnique.mockResolvedValue(
        inProgressConversation,
      );

      const message = {
        id: "message-1",
        content: dto.content,
        conversationId: "conversation-1",
        senderId: "customer-1",
      };

      prisma.message.create.mockResolvedValue(message);

      await expect(
        service.createMessage(
          "conversation-1",
          dto,
          "customer-1",
          "CUSTOMER",
        ),
      ).resolves.toEqual(message);

      expect(prisma.message.create).toHaveBeenCalled();
    });

    it("allows the assigned agent to send a message", async () => {
      prisma.conversation.findUnique.mockResolvedValue(
        inProgressConversation,
      );

      const message = {
        id: "message-2",
        content: dto.content,
        conversationId: "conversation-1",
        senderId: "agent-1",
      };

      prisma.message.create.mockResolvedValue(message);

      await expect(
        service.createMessage(
          "conversation-1",
          dto,
          "agent-1",
          "AGENT",
        ),
      ).resolves.toEqual(message);

      expect(prisma.message.create).toHaveBeenCalled();
    });

    it("rejects another customer", async () => {
      prisma.conversation.findUnique.mockResolvedValue(
        inProgressConversation,
      );

      await expect(
        service.createMessage(
          "conversation-1",
          dto,
          "customer-2",
          "CUSTOMER",
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(prisma.message.create).not.toHaveBeenCalled();
    });

    it("rejects an unassigned agent", async () => {
      prisma.conversation.findUnique.mockResolvedValue(
        inProgressConversation,
      );

      await expect(
        service.createMessage(
          "conversation-1",
          dto,
          "agent-2",
          "AGENT",
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(prisma.message.create).not.toHaveBeenCalled();
    });

    it("rejects administrators from sending messages", async () => {
      prisma.conversation.findUnique.mockResolvedValue(
        inProgressConversation,
      );

      await expect(
        service.createMessage(
          "conversation-1",
          dto,
          "admin-1",
          "ADMIN",
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(prisma.message.create).not.toHaveBeenCalled();
    });

    it.each(["OPEN", "RESOLVED", "REJECTED"])(
      "rejects messages when the conversation is %s",
      async (status) => {
        prisma.conversation.findUnique.mockResolvedValue({
          ...inProgressConversation,
          status,
        });

        await expect(
          service.createMessage(
            "conversation-1",
            dto,
            "customer-1",
            "CUSTOMER",
          ),
        ).rejects.toBeInstanceOf(ConflictException);

        expect(prisma.message.create).not.toHaveBeenCalled();
      },
    );

    it("returns not found for a missing conversation", async () => {
      prisma.conversation.findUnique.mockResolvedValue(null);

      await expect(
        service.createMessage(
          "missing-conversation",
          dto,
          "customer-1",
          "CUSTOMER",
        ),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(prisma.message.create).not.toHaveBeenCalled();
    });
  });

  describe("requestReopen", () => {
    const resolvedConversation = {
      id: "conversation-1",
      customerId: "customer-1",
      status: "RESOLVED",
      reopenRequestedAt: null,
    };

    const dto = {
      message: "My issue is still unresolved. Please reopen it.",
    };

    it("allows a customer to request reopening", async () => {
      const updatedConversation = {
        ...resolvedConversation,
        reopenRequestedAt: new Date(),
        reopenRequestMessage: dto.message,
      };
      prisma.conversation.updateMany.mockResolvedValue({ count: 1 });
      prisma.conversation.findUnique
        .mockResolvedValueOnce(resolvedConversation)
        .mockResolvedValueOnce(updatedConversation);

      await expect(
        service.requestReopen(
          "conversation-1",
          "customer-1",
          "CUSTOMER",
          dto,
        ),
      ).resolves.toEqual(updatedConversation);

      expect(prisma.conversation.updateMany).toHaveBeenCalledWith({
        where: {
          id: "conversation-1",
          customerId: "customer-1",
          status: "RESOLVED",
          reopenRequestedAt: null,
        },
        data: {
          reopenRequestedAt: expect.any(Date),
          reopenRequestMessage: dto.message,
        },
      });
    });

    it("rejects agents and admins", async () => {
      await expect(
        service.requestReopen(
          "conversation-1",
          "agent-1",
          "AGENT",
          dto,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);

      await expect(
        service.requestReopen(
          "conversation-1",
          "admin-1",
          "ADMIN",
          dto,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(prisma.conversation.findUnique).not.toHaveBeenCalled();
    });

    it("rejects requests for another customer's conversation", async () => {
      prisma.conversation.findUnique.mockResolvedValue({
        ...resolvedConversation,
        customerId: "customer-2",
      });

      await expect(
        service.requestReopen(
          "conversation-1",
          "customer-1",
          "CUSTOMER",
          dto,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(prisma.conversation.updateMany).not.toHaveBeenCalled();
    });

    it("returns not found for a missing conversation", async () => {
      prisma.conversation.findUnique.mockResolvedValue(null);

      await expect(
        service.requestReopen(
          "missing-conversation",
          "customer-1",
          "CUSTOMER",
          dto,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it("rejects requests for conversations that are not resolved", async () => {
      prisma.conversation.findUnique.mockResolvedValue({
        ...resolvedConversation,
        status: "OPEN",
      });

      await expect(
        service.requestReopen(
          "conversation-1",
          "customer-1",
          "CUSTOMER",
          dto,
        ),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(prisma.conversation.updateMany).not.toHaveBeenCalled();
    });

    it("rejects duplicate reopening requests", async () => {
      prisma.conversation.findUnique.mockResolvedValue({
        ...resolvedConversation,
        reopenRequestedAt: new Date(),
      });

      await expect(
        service.requestReopen(
          "conversation-1",
          "customer-1",
          "CUSTOMER",
          dto,
        ),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(prisma.conversation.updateMany).not.toHaveBeenCalled();
    });

    it("rejects a concurrent duplicate request", async () => {
      prisma.conversation.findUnique.mockResolvedValue(
        resolvedConversation,
      );
      prisma.conversation.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.requestReopen(
          "conversation-1",
          "customer-1",
          "CUSTOMER",
          dto,
        ),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it("rejects an empty reopening reason", async () => {
      await expect(
        service.requestReopen(
          "conversation-1",
          "customer-1",
          "CUSTOMER",
          { message: "   " },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(prisma.conversation.findUnique).not.toHaveBeenCalled();
    });
  });

  describe("generateFirstReply", () => {
    const conversation = {
      id: "conversation-1",
      subject: "Cannot access my account",
      description: "I cannot sign in after resetting my password.",
      status: "IN_PROGRESS",
      customerId: "customer-1",
      assignedAgentId: "agent-1",
      messages: [],
    };

    it("rejects customers from generating the first reply", async () => {
      await expect(
        service.generateFirstReply(
          "conversation-1",
          "customer-1",
          "CUSTOMER",
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(prisma.conversation.findUnique).not.toHaveBeenCalled();
    });

    it("returns not found for a missing conversation", async () => {
      prisma.conversation.findUnique.mockResolvedValue(null);

      await expect(
        service.generateFirstReply(
          "missing-conversation",
          "agent-1",
          "AGENT",
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it("rejects an agent who is not assigned to the conversation", async () => {
      prisma.conversation.findUnique.mockResolvedValue({
        ...conversation,
        assignedAgentId: "agent-2",
      });

      await expect(
        service.generateFirstReply(
          "conversation-1",
          "agent-1",
          "AGENT",
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(knowledgeBaseService.retrieveRelevantContext).not.toHaveBeenCalled();
    });

    it("rejects conversations that are not in progress", async () => {
      prisma.conversation.findUnique.mockResolvedValue({
        ...conversation,
        status: "OPEN",
      });

      await expect(
        service.generateFirstReply(
          "conversation-1",
          "agent-1",
          "AGENT",
        ),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(knowledgeBaseService.retrieveRelevantContext).not.toHaveBeenCalled();
    });

    it("rejects conversations that already have messages", async () => {
      prisma.conversation.findUnique.mockResolvedValue({
        ...conversation,
        messages: [
          { content: "An existing message" },
        ],
      });

      await expect(
        service.generateFirstReply(
          "conversation-1",
          "agent-1",
          "AGENT",
        ),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(knowledgeBaseService.retrieveRelevantContext).not.toHaveBeenCalled();
    });

    it("generates a first reply using relevant knowledge-base context", async () => {
      prisma.conversation.findUnique.mockResolvedValue(conversation);

      knowledgeBaseService.retrieveRelevantContext.mockResolvedValue([
        {
          documentTitle: "Account Support Guide",
          content: "Customers can reset their passwords.",
        },
      ]);

      aiService.generateConversationFirstReply.mockResolvedValue(
        "Please try resetting your password using the account recovery page.",
      );

      await expect(
        service.generateFirstReply(
          "conversation-1",
          "agent-1",
          "AGENT",
        ),
      ).resolves.toBe(
        "Please try resetting your password using the account recovery page.",
      );

      expect(
        knowledgeBaseService.retrieveRelevantContext,
      ).toHaveBeenCalledWith(
        `${conversation.subject}\n${conversation.description}`,
      );

      expect(
        aiService.generateConversationFirstReply,
      ).toHaveBeenCalledWith(
        conversation.subject,
        conversation.description,
        [
          {
            documentTitle: "Account Support Guide",
            content: "Customers can reset their passwords.",
          },
        ],
      );
    });

    it("does not generate a reply when knowledge retrieval fails", async () => {
      prisma.conversation.findUnique.mockResolvedValue(conversation);

      knowledgeBaseService.retrieveRelevantContext.mockRejectedValue(
        new Error("Knowledge retrieval failed"),
      );

      await expect(
        service.generateFirstReply(
          "conversation-1",
          "agent-1",
          "AGENT",
        ),
      ).rejects.toThrow("Knowledge retrieval failed");

      expect(
        aiService.generateConversationFirstReply,
      ).not.toHaveBeenCalled();
    });
  });


  describe("generateReplySuggestions", () => {
    const messages = [
      {
        content: "I cannot sign in after resetting my password.",
        sender: { role: "CUSTOMER" },
      },
      {
        content: "Have you tried the account recovery page?",
        sender: { role: "AGENT" },
      },
      {
        content: "Yes, but I still cannot access my account.",
        sender: { role: "CUSTOMER" },
      },
    ];

    const conversation = {
      id: "conversation-1",
      subject: "Cannot access my account",
      description: "I cannot sign in after resetting my password.",
      status: "IN_PROGRESS",
      customerId: "customer-1",
      assignedAgentId: "agent-1",
      messages,
    };

    it("rejects customers from generating reply suggestions", async () => {
      await expect(
        service.generateReplySuggestions(
          "conversation-1",
          "customer-1",
          "CUSTOMER",
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(prisma.conversation.findUnique).not.toHaveBeenCalled();
    });

    it("returns not found for a missing conversation", async () => {
      prisma.conversation.findUnique.mockResolvedValue(null);

      await expect(
        service.generateReplySuggestions(
          "missing-conversation",
          "agent-1",
          "AGENT",
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it("rejects an agent who is not assigned to the conversation", async () => {
      prisma.conversation.findUnique.mockResolvedValue({
        ...conversation,
        assignedAgentId: "agent-2",
      });

      await expect(
        service.generateReplySuggestions(
          "conversation-1",
          "agent-1",
          "AGENT",
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(aiService.summarizeTicket).not.toHaveBeenCalled();
    });

    it("rejects conversations that are not in progress", async () => {
      prisma.conversation.findUnique.mockResolvedValue({
        ...conversation,
        status: "RESOLVED",
      });

      await expect(
        service.generateReplySuggestions(
          "conversation-1",
          "agent-1",
          "AGENT",
        ),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(aiService.summarizeTicket).not.toHaveBeenCalled();
    });

    it("rejects conversations without a latest customer message", async () => {
      prisma.conversation.findUnique.mockResolvedValue({
        ...conversation,
        messages: [
          {
            content: "Please try again.",
            sender: { role: "AGENT" },
          },
        ],
      });

      await expect(
        service.generateReplySuggestions(
          "conversation-1",
          "agent-1",
          "AGENT",
        ),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(aiService.summarizeTicket).not.toHaveBeenCalled();
    });

    it("generates suggestions using conversation history and knowledge context", async () => {
      prisma.conversation.findUnique.mockResolvedValue(conversation);

      aiService.summarizeTicket.mockResolvedValue(
        "Customer cannot access their account after a password reset. The recovery page did not resolve the issue.",
      );

      knowledgeBaseService.retrieveRelevantContext.mockResolvedValue([
        {
          documentTitle: "Account Support Guide",
          content: "Customers can contact account support for login issues.",
        },
      ]);

      const suggestions = {
        direct: "I can help investigate your login issue.",
        clarifying: "Are you seeing an error when you try to sign in?",
        empathetic: "I understand how frustrating this must be. Let's work through it.",
      };

      aiService.generateConversationSuggestions.mockResolvedValue(
        suggestions,
      );

      await expect(
        service.generateReplySuggestions(
          "conversation-1",
          "agent-1",
          "AGENT",
        ),
      ).resolves.toEqual(suggestions);

      expect(aiService.summarizeTicket).toHaveBeenCalledWith(
        conversation.subject,
        [
          `Original customer request: ${conversation.description}`,
          "Conversation history:\nCUSTOMER: I cannot sign in after resetting my password.\nAGENT: Have you tried the account recovery page?\nCUSTOMER: Yes, but I still cannot access my account.",
        ].join("\n\n"),
      );

      expect(
        knowledgeBaseService.retrieveRelevantContext,
      ).toHaveBeenCalledWith(
        [
          conversation.subject,
          conversation.description,
          "Yes, but I still cannot access my account.",
        ].join("\n"),
      );

      expect(
        aiService.generateConversationSuggestions,
      ).toHaveBeenCalledWith(
        conversation.subject,
        conversation.description,
        "Customer cannot access their account after a password reset. The recovery page did not resolve the issue.",
        [
          {
            senderRole: "CUSTOMER",
            content: "I cannot sign in after resetting my password.",
          },
          {
            senderRole: "AGENT",
            content: "Have you tried the account recovery page?",
          },
          {
            senderRole: "CUSTOMER",
            content: "Yes, but I still cannot access my account.",
          },
        ],
        [
          {
            documentTitle: "Account Support Guide",
            content: "Customers can contact account support for login issues.",
          },
        ],
      );
    });

    it("does not generate suggestions when conversation summarization fails", async () => {
      prisma.conversation.findUnique.mockResolvedValue(conversation);

      aiService.summarizeTicket.mockRejectedValue(
        new Error("Conversation summarization failed"),
      );

      await expect(
        service.generateReplySuggestions(
          "conversation-1",
          "agent-1",
          "AGENT",
        ),
      ).rejects.toThrow("Conversation summarization failed");

      expect(
        knowledgeBaseService.retrieveRelevantContext,
      ).not.toHaveBeenCalled();

      expect(
        aiService.generateConversationSuggestions,
      ).not.toHaveBeenCalled();
    });

    it("does not generate suggestions when knowledge retrieval fails", async () => {
      prisma.conversation.findUnique.mockResolvedValue(conversation);

      aiService.summarizeTicket.mockResolvedValue(
        "Customer cannot access their account.",
      );

      knowledgeBaseService.retrieveRelevantContext.mockRejectedValue(
        new Error("Knowledge retrieval failed"),
      );

      await expect(
        service.generateReplySuggestions(
          "conversation-1",
          "agent-1",
          "AGENT",
        ),
      ).rejects.toThrow("Knowledge retrieval failed");

      expect(
        aiService.generateConversationSuggestions,
      ).not.toHaveBeenCalled();
    });
  });
});
