import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/**
 * Clean production bootstrap script.
 * Creates NO demo users or demo passwords — only ensures a default PracticeArea exists
 * so Heads can immediately open Area Map and pin their real college rehearsal building.
 */
async function main() {
  const existingArea = await prisma.practiceArea.findFirst({
    where: { isActive: true },
  });

  if (!existingArea) {
    await prisma.practiceArea.create({
      data: {
        name: "Utkarshh Abhinaya Practice Area",
        building: "Main Rehearsal Hall",
        campus: "College Campus",
        latitude: 19.07609,
        longitude: 72.877426,
        radiusMeters: 75,
        autoLogoutEnabled: true,
        graceSeconds: 10,
        isActive: true,
      },
    });
    console.log("Initialized default PracticeArea (update coordinates on Area Map).");
  } else {
    console.log(`PracticeArea already exists: ${existingArea.name}`);
  }
}

main()
  .catch((e) => {
    console.error("Production seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
