
import 'dotenv/config';

import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { chunkText } from '../src/knowledge-base/document-chunker.js';

async function main() {
  const config = new ConfigService(process.env);
  const prisma = new PrismaService(config);

  try {
    await prisma.$connect();

    const document = await prisma.knowledgeDocument.findFirst({
      where: { title: 'multi-chunk-test' },
      select: {
        title: true,
        extractedText: true,
        chunks: {
          orderBy: { chunkIndex: 'asc' },
          select: {
            chunkIndex: true,
            content: true,
            charCount: true,
          },
        },
      },
    });

    if (!document) {
      throw new Error('Document "multi-chunk-test" was not found.');
    }

    const newChunks = chunkText(document.extractedText);

    console.log('\n=== Document Chunk Comparison ===');
    console.log(`Document: ${document.title}`);
    console.log(`Original text: ${document.extractedText.length} characters`);
    console.log(`Existing chunks: ${document.chunks.length}`);
    console.log(`New chunks: ${newChunks.length}`);

    console.log('\n=== Stored Text Integrity Check ===');

    const sourceIndex = document.extractedText.indexOf('Lost');

    console.log(
    'Original extracted text:',
    JSON.stringify(
        document.extractedText.slice(sourceIndex - 60, sourceIndex + 100),
    ),
    );

    const textSamples = [
    {
        label: 'Extracted text',
        text: document.extractedText,
    },
    {
        label: 'Existing chunk 0',
        text: document.chunks[0]?.content ?? '',
    },
    {
        label: 'New chunk 0',
        text: newChunks[0] ?? '',
    },
    ];

    for (const sample of textSamples) {
    const index = sample.text.indexOf('administration');
    const snippet =
        index >= 0
        ? sample.text.slice(index, index + 35)
        : '(not found)';

    console.log(`\n${sample.label}:`);
    console.log('Text:', JSON.stringify(snippet));
    console.log(
        'Character codes:',
        index >= 0
        ? Array.from(snippet).map((char) => char.charCodeAt(0))
        : [],
    );
    const lostIndex = sample.text.indexOf('Lost');

    const lostSnippet =
    lostIndex >= 0
        ? sample.text.slice(lostIndex, lostIndex + 35)
        : '(not found)';

    console.log('Lost excerpt:', JSON.stringify(lostSnippet));
    console.log(
    'Lost character codes:',
    lostIndex >= 0
        ? Array.from(lostSnippet).map((char) => char.charCodeAt(0))
        : [],
    );
    }

    for (const chunk of document.chunks) {
    const index = chunk.content.indexOf('Lost');

    if (index !== -1) {
        console.log(
        `Existing chunk ${chunk.chunkIndex}:`,
        JSON.stringify(chunk.content.slice(index - 60, index + 100)),
        );
    }
    }

    console.log('\n=== Existing Chunks ===');

    for (const chunk of document.chunks) {
      console.log(
        `Chunk ${chunk.chunkIndex}: ${chunk.charCount} characters`,
      );
      console.log(`  Start: ${chunk.content.slice(0, 120)}`);
      console.log(`  End:   ${chunk.content.slice(-120)}`);
    }

    console.log('\n=== Boundary Excerpts ===');

    console.log(
    'Existing chunk 0 ending:\n',
    document.chunks[0]?.content.slice(-250),
    );

    console.log(
    'Existing chunk 1 beginning:\n',
    document.chunks[1]?.content.slice(0, 250),
    );

    console.log(
    'New chunk 0 ending:\n',
    newChunks[0]?.slice(-250),
    );

    console.log(
    'New chunk 1 beginning:\n',
    newChunks[1]?.slice(0, 250),
    );

    console.log('\n=== Newly Calculated Chunks ===');

    newChunks.forEach((chunk, index) => {
      console.log(`Chunk ${index}: ${chunk.length} characters`);
      console.log(`  Start: ${chunk.slice(0, 120)}`);
      console.log(`  End:   ${chunk.slice(-120)}`);
    });
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error('Chunk comparison failed:', error);
  process.exitCode = 1;
});
