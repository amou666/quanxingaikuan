import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const modelSeeds = [
    {
      name: 'nano-banana-2',
      provider: 'apiyi',
      type: 'vision',
      endpoint: 'https://api.apiyi.com/v1/chat/completions',
      costPerCall: 1,
      isEnabled: false,
    },
    {
      name: 'gpt-image-2-all',
      provider: 'apiyi',
      type: 'image_generation',
      endpoint: 'https://api.apiyi.com/v1/images/generations',
      costPerCall: 5,
      isEnabled: false,
    },
    {
      name: 'nano-banana-2',
      provider: 'apiyi',
      type: 'image_generation',
      endpoint: 'https://api.apiyi.com/v1/chat/completions',
      costPerCall: 5,
      isEnabled: false,
    },
    {
      name: 'nano_banana_2',
      provider: 'toapis',
      type: 'vision',
      endpoint: 'https://toapis.com/v1/chat/completions',
      costPerCall: 1,
      isEnabled: true,
    },
    {
      name: 'gpt-image-2',
      provider: 'toapis',
      type: 'image_generation',
      endpoint: 'https://toapis.com/v1/images/generations',
      costPerCall: 5,
      isEnabled: true,
    },
  ];

  for (const model of modelSeeds) {
    const existing = await prisma.modelConfig.findFirst({
      where: {
        name: model.name,
        provider: model.provider,
        type: model.type,
      },
    });

    if (existing) {
      await prisma.modelConfig.update({
        where: { id: existing.id },
        data: {
          name: model.name,
          provider: model.provider,
          type: model.type,
          endpoint: model.endpoint,
          costPerCall: model.costPerCall,
        },
      });
    } else {
      await prisma.modelConfig.create({ data: model });
    }
  }

  console.log('Seed data synced successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
