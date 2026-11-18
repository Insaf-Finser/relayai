# RelayAI

RelayAI is a full-stack AI-assisted customer support platform built with **NestJS, Next.js, PostgreSQL, Prisma, and Google Gemini**.

It brings customer conversations, ticket management, agent workflows, and a document-based knowledge assistant into one application. AI features assist support agents with ticket summaries, suggested replies, and answers grounded in uploaded knowledge documents.

> **Project status:** Development prototype. Core authentication, conversations, ticket workflows, AI agent assistance, and Knowledge Base/RAG functionality are implemented. Production deployment and further reliability improvements remain future work.

## Features

### Authentication and access control
- User registration and login.
- JWT-based authentication.
- Role-based access for customers, agents, and administrators.
- Protected API endpoints and role-aware operations.

### Customer support and conversations
- Create and manage support conversations.
- Real-time message delivery using Socket.IO.
- Conversation assignment and status management.
- Unread message tracking.
- Presence updates.

### Ticket management
- Customer ticket creation and ticket history.
- Agent ticket queue and ticket claiming.
- Limits on the number of active tickets an agent can claim.
- Administrative ticket assignment.
- Ticket status updates and reopen requests.
- Duplicate-ticket detection to assist staff.

### AI agent copilot
- AI-generated ticket summaries.
- AI-suggested replies for support agents.
- Human review and editing before sending suggested replies.

### Knowledge Base and RAG
- Upload PDF and TXT knowledge documents.
- Extract document text and split it into overlapping chunks.
- Generate 768-dimensional embeddings using Google Gemini.
- Store embeddings in PostgreSQL with pgvector.
- Retrieve relevant document chunks using vector similarity search.
- Generate answers grounded in retrieved knowledge.
- Return source document information with answers.
- Refuse to invent answers when the available documentation is insufficient.

Knowledge Base management is restricted to agents and administrators. Document uploads have a 5 MB file-size limit.

## Technology stack

| Area | Technologies |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS |
| Backend | NestJS 12, TypeScript, REST API |
| Database | PostgreSQL 17, Prisma ORM 7 |
| Vector search | pgvector |
| Authentication | JWT, Passport |
| Real-time communication | Socket.IO |
| AI | Google Gemini API |
| Document processing | pdf-parse, Multer |
| Supporting services | Redis 7 |
| Development | npm workspaces, Docker Compose, Vitest |

## Architecture

The repository is organized as an npm-workspaces monorepo:

```text
relayai/
├── apps/
│   ├── api/
│   │   ├── prisma/
│   │   │   └── migrations/
│   │   ├── scripts/
│   │   ├── src/
│   │   │   ├── ai/
│   │   │   ├── auth/
│   │   │   ├── conversations/
│   │   │   ├── knowledge-base/
│   │   │   ├── tickets/
│   │   │   └── ...
│   │   └── package.json
│   └── web/
│       ├── app/
│       ├── lib/
│       ├── public/
│       └── package.json
├── docker-compose.yml
├── package.json
├── package-lock.json
└── README.md
```

## Prerequisites

Install the following before running the project:

- Node.js 22 or a compatible supported version.
- npm.
- Docker Desktop with Docker Compose.
- A Google Gemini API key.

## Local development setup

### 1. Install dependencies

From the repository root:

```powershell
npm install
```

### 2. Start PostgreSQL and Redis

```powershell
docker compose up -d
```

Docker Compose starts:

| Service | Local address |
|---|---|
| PostgreSQL | `localhost:5433` |
| Redis | `localhost:6379` |

PostgreSQL uses the `pgvector/pgvector:pg17` image so the database can support vector embeddings.

### 3. Configure the API

Create `apps/api/.env`:

```env
PORT=3001
DATABASE_URL="postgresql://relayai:relayai_dev_password@localhost:5433/relayai?schema=public"
JWT_SECRET="replace-with-a-long-random-secret"
GEMINI_API_KEY="your-gemini-api-key"
```

Use your own secure JWT secret and Gemini API key. The database credentials shown are for the local Docker development configuration.

### 4. Configure the frontend

Create `apps/web/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:3001
```

### 5. Generate Prisma Client and apply migrations

From the repository root:

```powershell
cd apps/api
npx prisma generate
npx prisma migrate deploy
```

Return to the repository root:

```powershell
cd ../..
```

### 6. Start the application

Open two PowerShell terminals at the repository root.

Terminal 1 — API:

```powershell
npm run dev:api
```

Terminal 2 — Web application:

```powershell
npm run dev:web
```

The application uses these local development addresses:

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:3001`

## API overview

The Knowledge Base endpoints are protected by JWT authentication and require an agent or administrator role.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/knowledge-base` | List knowledge documents |
| POST | `/api/knowledge-base/upload` | Upload a PDF or TXT document |
| DELETE | `/api/knowledge-base/:id` | Delete a knowledge document |
| POST | `/api/knowledge-base/search` | Search relevant document chunks |
| POST | `/api/knowledge-base/ask` | Ask a question using retrieved knowledge |

The upload endpoint expects a multipart form-data field named `file`.

## Testing and validation

From `apps/api`, run the backend test suite:

```powershell
npx vitest run --pool=threads --maxWorkers=1
```

Run the TypeScript check:

```powershell
npx tsc --noEmit
```

Build the API:

```powershell
npm run build
```

The repository also contains RAG evaluation scripts under `apps/api/scripts/` for examining retrieval quality, context selection, embedding distances, and answer behavior.

For example:

```powershell
npx tsx scripts/run-rag-answer-evaluation.ts
```

## Database models

The Prisma schema includes models for:

- `User`
- `Ticket`
- `Conversation`
- `Message`
- `MessageRead`
- `KnowledgeDocument`
- `KnowledgeChunk`

Knowledge documents are associated with their uploader, while knowledge chunks store extracted text and vector embeddings.

## Current limitations and future improvements

Potential next development areas include:

- Background document processing with BullMQ.
- More extensive RAG evaluation using larger and more diverse datasets.
- Improved retrieval precision and answer-quality evaluation.
- Production deployment, monitoring, and reliability improvements.
- Expanded frontend workflows for knowledge management.

## License

RelayAI is currently a private development project and is not published under an open-source license.