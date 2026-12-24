import { PrismaClient, UserRole, HeritageCategory, ContentStatus } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Clean existing data
  await prisma.heritageItem.deleteMany();
  await prisma.user.deleteMany();

  // Create mock users
  const admin = await prisma.user.create({
    data: {
      email: 'admin@saanjh.in',
      name: 'Aditya Sharma',
      role: UserRole.ADMIN,
      isVerified: true,
    },
  });

  const contributor = await prisma.user.create({
    data: {
      email: 'contributor@saanjh.in',
      name: 'Priya Patel',
      role: UserRole.CONTRIBUTOR,
      isVerified: true,
    },
  });

  console.log(`Created users: ${admin.name} (Admin), ${contributor.name} (Contributor)`);

  // Create mock heritage items
  const items = [
    {
      title: 'Taj Mahal',
      slug: 'taj-mahal',
      description: 'The Taj Mahal is an Islamic ivory-white marble mausoleum on the south bank of the Yamuna river in the Indian city of Agra. It was commissioned in 1632 by the Mughal emperor Shah Jahan to house the tomb of his favourite wife, Mumtaz Mahal.',
      category: HeritageCategory.MONUMENT,
      region: 'Agra',
      state: 'Uttar Pradesh',
      tags: ['mausoleum', 'marble', 'mughal', 'unesco'],
      imageUrls: ['https://images.unsplash.com/photo-1564507592333-c60657eea523'],
      isUnesco: true,
      status: ContentStatus.PUBLISHED,
      viewCount: 1250,
    },
    {
      title: 'Kathak Dance Recital',
      slug: 'kathak-dance-recital',
      description: 'Kathak is one of the eight major forms of Indian classical dance. The origin of Kathak is traditionally attributed to the traveling bards of ancient northern India known as Kathakars or storytellers.',
      category: HeritageCategory.DANCE,
      region: 'Lucknow',
      state: 'Uttar Pradesh',
      tags: ['dance', 'classical', 'kathak', 'performing-arts'],
      imageUrls: ['https://images.unsplash.com/photo-1615887023516-9b6bcd559e87'],
      isUnesco: false,
      status: ContentStatus.PUBLISHED,
      viewCount: 450,
    },
    {
      title: 'Ajanta Caves',
      slug: 'ajanta-caves',
      description: 'The Ajanta Caves are 30 rock-cut Buddhist cave monuments which date from the 2nd century BCE to about 480 CE in Aurangabad district of Maharashtra state of India. The caves include paintings and rock-cut sculptures described as among the finest surviving examples of ancient Indian art.',
      category: HeritageCategory.MONUMENT,
      region: 'Aurangabad',
      state: 'Maharashtra',
      tags: ['caves', 'buddhist', 'rock-cut', 'paintings', 'unesco'],
      imageUrls: ['https://images.unsplash.com/photo-1600100397608-f010e42edb8e'],
      isUnesco: true,
      status: ContentStatus.PUBLISHED,
      viewCount: 890,
    },
  ];

  for (const item of items) {
    await prisma.heritageItem.create({
      data: item,
    });
  }

  console.log(`✅ Seeded ${items.length} heritage items.`);
}

main()
  .catch((e) => {
    console.error('Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
