import bcrypt from 'bcryptjs';
import {
  PrismaClient,
  UserRole,
  HeritageCategory,
  ContentStatus,
  CostAvailability,
} from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  if (
    process.env.NODE_ENV === 'production' &&
    process.env.ALLOW_PROD_SEED !== 'true'
  ) {
    throw new Error(
      'Refusing to run destructive seed in production. Set ALLOW_PROD_SEED=true to override explicitly.'
    );
  }

  console.log('🌱 Seeding database...');

  await prisma.aiMessage.deleteMany();
  await prisma.aiConversation.deleteMany();
  await prisma.budgetEstimate.deleteMany();
  await prisma.tripStop.deleteMany();
  await prisma.tripDay.deleteMany();
  await prisma.trip.deleteMany();
  await prisma.bookmark.deleteMany();
  await prisma.heritageItemCategory.deleteMany();
  await prisma.category.deleteMany();
  await prisma.heritageItem.deleteMany();
  await prisma.regionCostProfile.deleteMany();
  await prisma.user.deleteMany();

  const devPassword = process.env.SEED_DEFAULT_PASSWORD || 'Saanjh@123';
  const devPasswordHash = await bcrypt.hash(devPassword, 10);

  const admin = await prisma.user.create({
    data: {
      email: 'admin@saanjh.in',
      name: 'Aditya Sharma',
      passwordHash: devPasswordHash,
      role: UserRole.ADMIN,
      isVerified: true,
    },
  });

  const contributor = await prisma.user.create({
    data: {
      email: 'contributor@saanjh.in',
      name: 'Priya Patel',
      passwordHash: devPasswordHash,
      role: UserRole.CONTRIBUTOR,
      isVerified: true,
    },
  });

  const traveler = await prisma.user.create({
    data: {
      email: 'traveler@saanjh.in',
      name: 'Aarav Mehta',
      passwordHash: devPasswordHash,
      role: UserRole.USER,
      isVerified: true,
    },
  });

  console.log(
    `Created users: ${admin.name} (Admin), ${contributor.name} (Contributor), ${traveler.name} (Traveler)`
  );

  const items = [
    {
      title: 'Taj Mahal',
      slug: 'taj-mahal',
      summary: 'Ivory-white marble mausoleum on the Yamuna riverbanks in Agra.',
      description:
        'The Taj Mahal is an ivory-white marble mausoleum on the south bank of the Yamuna river in Agra. Commissioned in 1632 by Mughal emperor Shah Jahan, it is celebrated for symmetrical pietra dura inlay and charbagh gardens.',
      category: HeritageCategory.MONUMENT,
      city: 'Agra',
      region: 'Agra',
      state: 'Uttar Pradesh',
      latitude: 27.1751,
      longitude: 78.0421,
      historicalEra: 'Mughal Empire (1632–1653)',
      timings: 'Sunrise to Sunset (Closed Fridays)',
      avgVisitMins: 150,
      bestSeason: 'October to March',
      entryFeeStatus: CostAvailability.KNOWN,
      entryFeeIndian: 50,
      entryFeeForeign: 1100,
      entryFeeNotes: 'Additional ₹200 applies for main mausoleum entry.',
      highlights: ['Main Marble Mausoleum', 'Charbagh Gardens', 'Yamuna Riverfront View'],
      tags: ['mausoleum', 'marble', 'mughal', 'unesco'],
      imageUrls: ['https://images.unsplash.com/photo-1564507592333-c60657eea523'],
      isUnesco: true,
      status: ContentStatus.PUBLISHED,
      viewCount: 1250,
    },
    {
      title: 'Agra Fort',
      slug: 'agra-fort',
      summary: '16th-century red sandstone Mughal imperial fortress overlooking the Yamuna.',
      description:
        'Agra Fort served as the main residence of the emperors of the Mughal Dynasty until 1638. Its massive red sandstone ramparts enclose palaces such as Jahangir Mahal, Khas Mahal, and Diwan-i-Khas.',
      category: HeritageCategory.FORT,
      city: 'Agra',
      region: 'Agra',
      state: 'Uttar Pradesh',
      latitude: 27.1795,
      longitude: 78.0211,
      historicalEra: 'Mughal Empire (1565–1573)',
      timings: '6:00 AM – 6:00 PM',
      avgVisitMins: 120,
      bestSeason: 'October to March',
      entryFeeStatus: CostAvailability.KNOWN,
      entryFeeIndian: 50,
      entryFeeForeign: 650,
      highlights: ['Diwan-i-Am', 'Musamman Burj', 'Jahangir Palace'],
      tags: ['fort', 'mughal', 'red-sandstone', 'unesco'],
      imageUrls: ['https://images.unsplash.com/photo-1587474260584-136574528ed5'],
      isUnesco: true,
      status: ContentStatus.PUBLISHED,
      viewCount: 740,
    },
    {
      title: 'Fatehpur Sikri',
      slug: 'fatehpur-sikri',
      summary: 'Abandoned 16th-century Mughal capital built by Emperor Akbar.',
      description:
        'Founded in 1569 by Emperor Akbar, Fatehpur Sikri showcases a fusion of Timurid, Persian, and Indian architectural styles, highlighted by Buland Darwaza and Panch Mahal.',
      category: HeritageCategory.MONUMENT,
      city: 'Fatehpur Sikri',
      region: 'Agra',
      state: 'Uttar Pradesh',
      latitude: 27.0945,
      longitude: 77.6679,
      historicalEra: 'Mughal Empire (1569–1585)',
      timings: '6:00 AM – 6:00 PM',
      avgVisitMins: 120,
      bestSeason: 'October to March',
      entryFeeStatus: CostAvailability.KNOWN,
      entryFeeIndian: 50,
      entryFeeForeign: 610,
      highlights: ['Buland Darwaza', 'Panch Mahal', 'Tomb of Salim Chishti'],
      tags: ['mughal', 'akbar', 'sandstone', 'unesco'],
      imageUrls: ['/hero.png'],
      isUnesco: true,
      status: ContentStatus.PUBLISHED,
      viewCount: 510,
    },
    {
      title: 'Amber Fort',
      slug: 'amber-fort',
      summary: 'Hilltop Rajput fortress-palace overlooking Maota Lake near Jaipur.',
      description:
        'Built in 1592 by Raja Man Singh I, Amber Fort blends Rajput valor with Mughal elegance across courtyards, the dazzling Sheesh Mahal (Mirror Palace), and stepped fortifications.',
      category: HeritageCategory.FORT,
      city: 'Jaipur',
      region: 'Jaipur',
      state: 'Rajasthan',
      latitude: 26.9855,
      longitude: 75.8513,
      historicalEra: 'Kachwaha Rajput Era (1592)',
      timings: '8:00 AM – 5:30 PM',
      avgVisitMins: 150,
      bestSeason: 'October to March',
      entryFeeStatus: CostAvailability.KNOWN,
      entryFeeIndian: 100,
      entryFeeForeign: 550,
      highlights: ['Sheesh Mahal', 'Ganesh Pol', 'Maota Lake Ramparts'],
      tags: ['fort', 'rajput', 'jaipur', 'unesco'],
      imageUrls: ['/hero.png'],
      isUnesco: true,
      status: ContentStatus.PUBLISHED,
      viewCount: 980,
    },
    {
      title: 'Hawa Mahal',
      slug: 'hawa-mahal',
      summary: 'Five-storey pink sandstone honeycomb facade in the heart of Jaipur.',
      description:
        'Constructed in 1799 by Maharaja Sawai Pratap Singh, Hawa Mahal features 953 intricately latticed jharokha windows designed to channel cool breezes through the royal chambers.',
      category: HeritageCategory.PALACE,
      city: 'Jaipur',
      region: 'Jaipur',
      state: 'Rajasthan',
      latitude: 26.9239,
      longitude: 75.8267,
      historicalEra: '1799 CE',
      timings: '9:00 AM – 5:00 PM',
      avgVisitMins: 60,
      bestSeason: 'October to March',
      entryFeeStatus: CostAvailability.KNOWN,
      entryFeeIndian: 50,
      entryFeeForeign: 200,
      highlights: ['953 Jharokha Windows', 'Old City Views', 'Pink Sandstone Facade'],
      tags: ['palace', 'jaipur', 'pink-city', 'architecture'],
      imageUrls: ['/hero.png'],
      isUnesco: false,
      status: ContentStatus.PUBLISHED,
      viewCount: 830,
    },
    {
      title: 'Jantar Mantar Jaipur',
      slug: 'jantar-mantar-jaipur',
      summary: '18th-century astronomical observatory housing the world’s largest stone sundial.',
      description:
        'Commissioned by Sawai Jai Singh II in 1734, this collection of 19 monumental masonry instruments enabled naked-eye astronomical observations with remarkable accuracy.',
      category: HeritageCategory.MONUMENT,
      city: 'Jaipur',
      region: 'Jaipur',
      state: 'Rajasthan',
      latitude: 26.9248,
      longitude: 75.8246,
      historicalEra: '1734 CE',
      timings: '9:00 AM – 5:00 PM',
      avgVisitMins: 75,
      bestSeason: 'October to March',
      entryFeeStatus: CostAvailability.KNOWN,
      entryFeeIndian: 50,
      entryFeeForeign: 200,
      highlights: ['Samrat Yantra Sundial', 'Rashi Valaya', 'Astronomical Heritage'],
      tags: ['observatory', 'astronomy', 'jaipur', 'unesco'],
      imageUrls: ['/hero.png'],
      isUnesco: true,
      status: ContentStatus.PUBLISHED,
      viewCount: 615,
    },
    {
      title: 'Ajanta Caves',
      slug: 'ajanta-caves',
      summary: '30 rock-cut Buddhist cave monuments famed for ancient murals and sculptures.',
      description:
        'The Ajanta Caves are 30 rock-cut Buddhist cave monuments dating from the 2nd century BCE to about 480 CE in Maharashtra, preserving extraordinary ancient paintings and chaitya halls.',
      category: HeritageCategory.MONUMENT,
      city: 'Chhatrapati Sambhajinagar',
      region: 'Aurangabad',
      state: 'Maharashtra',
      latitude: 20.5519,
      longitude: 75.7033,
      historicalEra: '2nd Century BCE – 480 CE',
      timings: '9:00 AM – 5:00 PM (Closed Mondays)',
      avgVisitMins: 180,
      bestSeason: 'November to March',
      entryFeeStatus: CostAvailability.KNOWN,
      entryFeeIndian: 40,
      entryFeeForeign: 600,
      highlights: ['Cave 1 Bodhisattva Murals', 'Cave 26 Chaitya Hall', 'Waghora Gorge'],
      tags: ['caves', 'buddhist', 'rock-cut', 'paintings', 'unesco'],
      imageUrls: ['/ajanta.png'],
      isUnesco: true,
      status: ContentStatus.PUBLISHED,
      viewCount: 890,
    },
    {
      title: 'Ellora Caves',
      slug: 'ellora-caves',
      summary: 'Monumental rock-cut complex spanning Buddhist, Hindu, and Jain shrines.',
      description:
        'Carved into the Charanandri hills between the 6th and 10th centuries CE, Ellora showcases 34 caves including the monolithic Kailasa Temple (Cave 16), excavated top-down from a single basalt cliff.',
      category: HeritageCategory.TEMPLE,
      city: 'Chhatrapati Sambhajinagar',
      region: 'Aurangabad',
      state: 'Maharashtra',
      latitude: 20.0268,
      longitude: 75.1771,
      historicalEra: '6th – 10th Century CE',
      timings: '6:00 AM – 6:00 PM (Closed Tuesdays)',
      avgVisitMins: 180,
      bestSeason: 'November to March',
      entryFeeStatus: CostAvailability.KNOWN,
      entryFeeIndian: 40,
      entryFeeForeign: 600,
      highlights: ['Kailasa Temple (Cave 16)', 'Vishvakarma Cave', 'Jain Indra Sabha'],
      tags: ['caves', 'monolithic', 'kailasa', 'unesco'],
      imageUrls: ['/ajanta.png'],
      isUnesco: true,
      status: ContentStatus.PUBLISHED,
      viewCount: 845,
    },
    {
      title: 'Hampi Group of Monuments',
      slug: 'hampi-monuments',
      summary: 'Boulder-strewn ruins of the 14th-century Vijayanagara imperial capital.',
      description:
        'Set amidst dramatic granite boulders along the Tungabhadra River, Hampi preserves the Vittala Temple musical pillars, Virupaksha Temple, and royal enclosures of the Vijayanagara Empire.',
      category: HeritageCategory.MONUMENT,
      city: 'Hampi',
      region: 'Vijayanagara',
      state: 'Karnataka',
      latitude: 15.335,
      longitude: 76.46,
      historicalEra: 'Vijayanagara Empire (14th–16th Century)',
      timings: '6:00 AM – 6:00 PM',
      avgVisitMins: 240,
      bestSeason: 'October to February',
      entryFeeStatus: CostAvailability.KNOWN,
      entryFeeIndian: 40,
      entryFeeForeign: 600,
      entryFeeNotes: 'Ticket covers Vittala Temple & Royal Enclosure.',
      highlights: ['Vittala Stone Chariot', 'Musical Pillars', 'Virupaksha Temple'],
      tags: ['vijayanagara', 'ruins', 'temples', 'unesco'],
      imageUrls: ['/hero.png'],
      isUnesco: true,
      status: ContentStatus.PUBLISHED,
      viewCount: 910,
    },
    {
      title: 'Konark Sun Temple',
      slug: 'konark-sun-temple',
      summary: '13th-century Kalinga temple sculpted as a colossal stone chariot of Surya.',
      description:
        'Built around 1250 CE by King Narasimhadeva I, the Konark Sun Temple features 24 intricately carved stone wheels serving as sundials and seven galloping steeds facing the Bay of Bengal.',
      category: HeritageCategory.TEMPLE,
      city: 'Konark',
      region: 'Puri',
      state: 'Odisha',
      latitude: 19.8876,
      longitude: 86.0945,
      historicalEra: 'Eastern Ganga Dynasty (c. 1250 CE)',
      timings: '6:00 AM – 8:00 PM',
      avgVisitMins: 120,
      bestSeason: 'October to March',
      entryFeeStatus: CostAvailability.KNOWN,
      entryFeeIndian: 40,
      entryFeeForeign: 600,
      highlights: ['24 Stone Sundial Wheels', 'Jagamohana Hall', 'Kalinga Sculptures'],
      tags: ['temple', 'kalinga', 'surya', 'unesco'],
      imageUrls: ['/konark.png'],
      isUnesco: true,
      status: ContentStatus.PUBLISHED,
      viewCount: 790,
    },
    {
      title: 'Sri Harmandir Sahib (Golden Temple)',
      slug: 'golden-temple',
      summary: 'Holiest Sikh gurdwara shimmering in the Amrit Sarovar sacred pool.',
      description:
        'Founded in the late 16th century in Amritsar, Sri Harmandir Sahib welcomes visitors of all faiths with continuous kirtan and the world’s largest community langar.',
      category: HeritageCategory.TEMPLE,
      city: 'Amritsar',
      region: 'Amritsar',
      state: 'Punjab',
      latitude: 31.62,
      longitude: 74.8765,
      historicalEra: '1588–1604 CE',
      timings: 'Open 24 Hours',
      avgVisitMins: 120,
      bestSeason: 'October to March',
      entryFeeStatus: CostAvailability.KNOWN,
      entryFeeIndian: 0,
      entryFeeForeign: 0,
      entryFeeNotes: 'Free entry for all visitors; head covering required.',
      highlights: ['Amrit Sarovar', 'Akal Takht', 'Community Langar'],
      tags: ['sikh', 'spiritual', 'amritsar', 'gurdwara'],
      imageUrls: ['/golden_temple.png'],
      isUnesco: false,
      status: ContentStatus.PUBLISHED,
      viewCount: 1100,
    },
    {
      title: 'Nalanda Mahavihara',
      slug: 'nalanda-university',
      summary: 'Ruins of ancient India’s great monastic university (5th–12th century CE).',
      description:
        'Nalanda flourished for over 700 years as a residential center of Buddhist learning, attracting scholars from across Asia to its brick monasteries, stupas, and famed libraries.',
      category: HeritageCategory.MONASTERY,
      city: 'Nalanda',
      region: 'Rajgir',
      state: 'Bihar',
      latitude: 25.1357,
      longitude: 85.443,
      historicalEra: 'Gupta & Pala Eras (5th–12th Century CE)',
      timings: '9:00 AM – 5:00 PM',
      avgVisitMins: 120,
      bestSeason: 'October to March',
      entryFeeStatus: CostAvailability.KNOWN,
      entryFeeIndian: 40,
      entryFeeForeign: 600,
      highlights: ['Sariputta Stupa', 'Brick Monastic Courtyards', 'Nalanda Archaeological Museum'],
      tags: ['monastery', 'buddhist', 'university', 'unesco'],
      imageUrls: ['/nalanda.png'],
      isUnesco: true,
      status: ContentStatus.PUBLISHED,
      viewCount: 640,
    },
    {
      title: 'Great Stupa at Sanchi',
      slug: 'sanchi-stupa',
      summary: 'Oldest surviving stone Buddhist sanctuary commissioned by Emperor Ashoka.',
      description:
        'Originally built by Mauryan Emperor Ashoka in the 3rd century BCE, Sanchi Stupa is crowned by four intricately sculpted torana gateways narrating Jataka tales and the life of the Buddha.',
      category: HeritageCategory.MONUMENT,
      city: 'Sanchi',
      region: 'Raisen',
      state: 'Madhya Pradesh',
      latitude: 23.4793,
      longitude: 77.7397,
      historicalEra: '3rd Century BCE – 1st Century CE',
      timings: '6:30 AM – 6:30 PM',
      avgVisitMins: 120,
      bestSeason: 'October to March',
      entryFeeStatus: CostAvailability.KNOWN,
      entryFeeIndian: 40,
      entryFeeForeign: 600,
      highlights: ['Four Carved Torana Gateways', 'Ashokan Pillar', 'Stupa No. 1'],
      tags: ['stupa', 'ashoka', 'buddhist', 'unesco'],
      imageUrls: ['/sanchi.png'],
      isUnesco: true,
      status: ContentStatus.PUBLISHED,
      viewCount: 680,
    },
    {
      title: 'Kathak Dance Recital',
      slug: 'kathak-dance-recital',
      summary: 'Classical North Indian storytelling dance rooted in ancient Kathakar traditions.',
      description:
        'Kathak is one of the eight major forms of Indian classical dance. The origin of Kathak is traditionally attributed to the traveling bards of ancient northern India known as Kathakars or storytellers.',
      category: HeritageCategory.DANCE,
      city: 'Lucknow',
      region: 'Lucknow',
      state: 'Uttar Pradesh',
      latitude: 26.8467,
      longitude: 80.9462,
      historicalEra: 'Ancient to Awadh Gharana Era',
      timings: 'Evening cultural performances (varies by venue)',
      avgVisitMins: 90,
      bestSeason: 'October to March',
      entryFeeStatus: CostAvailability.UNAVAILABLE,
      entryFeeNotes: 'Ticket prices vary by auditorium or cultural festival.',
      highlights: ['Lucknow Gharana Abhinaya', 'Rhythmic Tatkar Footwork', 'Live Tabla & Sarangi'],
      tags: ['dance', 'classical', 'kathak', 'performing-arts'],
      imageUrls: ['https://images.unsplash.com/photo-1615887023516-9b6bcd559e87'],
      isUnesco: false,
      status: ContentStatus.PUBLISHED,
      viewCount: 450,
    },
  ];

  for (const item of items) {
    await prisma.heritageItem.create({
      data: item,
    });
  }

  await prisma.regionCostProfile.createMany({
    data: [
      {
        state: 'Rajasthan',
        city: 'Jaipur',
        budgetStayNightInr: 900,
        midStayNightInr: 2800,
        comfortStayNightInr: 6500,
        foodDayBudgetInr: 450,
        foodDayMidInr: 950,
        foodDayComfortInr: 2000,
        localTransitDayInr: 400,
      },
      {
        state: 'Uttar Pradesh',
        city: 'Agra',
        budgetStayNightInr: 850,
        midStayNightInr: 2500,
        comfortStayNightInr: 6000,
        foodDayBudgetInr: 400,
        foodDayMidInr: 850,
        foodDayComfortInr: 1800,
        localTransitDayInr: 350,
      },
      {
        state: 'Maharashtra',
        city: 'Aurangabad',
        budgetStayNightInr: 950,
        midStayNightInr: 2600,
        comfortStayNightInr: 5500,
        foodDayBudgetInr: 450,
        foodDayMidInr: 900,
        foodDayComfortInr: 1800,
        localTransitDayInr: 500,
      },
      {
        state: 'Karnataka',
        city: 'Hampi',
        budgetStayNightInr: 800,
        midStayNightInr: 2400,
        comfortStayNightInr: 5200,
        foodDayBudgetInr: 400,
        foodDayMidInr: 800,
        foodDayComfortInr: 1600,
        localTransitDayInr: 450,
      },
      {
        state: 'Odisha',
        city: 'Puri',
        budgetStayNightInr: 850,
        midStayNightInr: 2400,
        comfortStayNightInr: 5200,
        foodDayBudgetInr: 400,
        foodDayMidInr: 800,
        foodDayComfortInr: 1600,
        localTransitDayInr: 400,
      },
      {
        state: 'Punjab',
        city: 'Amritsar',
        budgetStayNightInr: 800,
        midStayNightInr: 2300,
        comfortStayNightInr: 5000,
        foodDayBudgetInr: 350,
        foodDayMidInr: 750,
        foodDayComfortInr: 1600,
        localTransitDayInr: 300,
      },
    ],
  });

  console.log(`✅ Seeded ${items.length} heritage items and 6 regional cost profiles.`);
}

main()
  .catch((e) => {
    console.error('Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
