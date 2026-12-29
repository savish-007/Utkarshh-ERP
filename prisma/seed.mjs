import crypto from "node:crypto";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function makeQrToken(studentId) {
  const cleanId = studentId
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(-6)
    .padStart(4, "0");
  const rand = crypto
    .createHash("sha256")
    .update(`stagetrack-${studentId}`)
    .digest("hex")
    .slice(0, 12)
    .toUpperCase();
  return `STG-${cleanId}-${rand}`;
}

function offsetCoord(lat, lng, northM, eastM) {
  const R = 6371000;
  const dLat = northM / R;
  const dLng = eastM / (R * Math.cos((lat * Math.PI) / 180));
  return {
    lat: Number((lat + (dLat * 180) / Math.PI).toFixed(6)),
    lng: Number((lng + (dLng * 180) / Math.PI).toFixed(6)),
  };
}

function distanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

async function main() {
  console.log("Seeding StageTrack Theater Club ERP...");

  // Default college auditorium coordinates (can be changed on the live map by Heads)
  const centerLat = 19.07609;
  const centerLng = 72.877426;
  const radiusMeters = 75;

  let area = await prisma.practiceArea.findFirst({
    where: { isActive: true },
  });

  if (!area) {
    area = await prisma.practiceArea.create({
      data: {
        name: "Main Auditorium & Rehearsal Wing",
        building: "Cultural Block B — 2nd Floor Hall",
        campus: "Central College Campus",
        latitude: centerLat,
        longitude: centerLng,
        radiusMeters,
        autoLogoutEnabled: true,
        graceSeconds: 10,
        isActive: true,
      },
    });
  }

  const demoPasswordHash = hashPassword("demo1234");

  const usersSeed = [
    {
      name: "Aarav Deshmukh",
      email: "head@stagetrack.edu",
      role: "HEAD",
      department: "ALL",
      studentId: "HD-2026-001",
      phone: "+91 98201 11223",
      yearOfStudy: "4th Year",
      bio: "President & Main Attendance Head — Rangmanch Theater Club.",
      offset: [8, 6],
    },
    {
      name: "Meera Kulkarni",
      email: "sethead@stagetrack.edu",
      role: "HEAD",
      department: "SET",
      studentId: "HD-2026-002",
      phone: "+91 98201 44556",
      yearOfStudy: "3rd Year",
      bio: "Backstage & Set Construction Lead. Coordinates rehearsal entry & checkout.",
      offset: [-12, 14],
    },
    {
      name: "Rohan Nair",
      email: "set@stagetrack.edu",
      role: "MEMBER",
      department: "SET",
      studentId: "TH-2026-101",
      phone: "+91 98111 20001",
      yearOfStudy: "2nd Year",
      bio: "Stage flats carpentry, rigging cues & lighting tower assistant.",
      offset: [18, -10],
    },
    {
      name: "Ishita Verma",
      email: "set2@stagetrack.edu",
      role: "MEMBER",
      department: "SET",
      studentId: "TH-2026-102",
      phone: "+91 98111 20002",
      yearOfStudy: "1st Year",
      bio: "Backdrop painting and quick scene transition crew.",
      offset: [25, 22],
    },
    {
      name: "Kabir Joshi",
      email: "property@stagetrack.edu",
      role: "MEMBER",
      department: "PROPERTY",
      studentId: "TH-2026-201",
      phone: "+91 98111 20003",
      yearOfStudy: "3rd Year",
      bio: "Lead props master handling stage inventory & cue tables.",
      offset: [-15, -20],
    },
    {
      name: "Sana Sheikh",
      email: "property2@stagetrack.edu",
      role: "MEMBER",
      department: "PROPERTY",
      studentId: "TH-2026-202",
      phone: "+91 98111 20004",
      yearOfStudy: "2nd Year",
      bio: "Hand props sourcing, fragile prop maintenance, and wing resets.",
      offset: [95, 110], // Outside building!
    },
    {
      name: "Ananya Iyer",
      email: "costume@stagetrack.edu",
      role: "MEMBER",
      department: "COSTUME",
      studentId: "TH-2026-301",
      phone: "+91 98111 20005",
      yearOfStudy: "3rd Year",
      bio: "Period costume designer and green room wardrobe coordinator.",
      offset: [5, -30],
    },
    {
      name: "Tanvi Sawant",
      email: "costume2@stagetrack.edu",
      role: "MEMBER",
      department: "COSTUME",
      studentId: "TH-2026-302",
      phone: "+91 98111 20006",
      yearOfStudy: "1st Year",
      bio: "Alterations, draping, and quick-change backstage assistance.",
      offset: [-32, 18],
    },
    {
      name: "Diya Chatterjee",
      email: "makeup@stagetrack.edu",
      role: "MEMBER",
      department: "MAKEUP",
      studentId: "TH-2026-401",
      phone: "+91 98111 20007",
      yearOfStudy: "2nd Year",
      bio: "Character age makeup, prosthetics, and stage lighting skin prep.",
      offset: [22, 5],
    },
    {
      name: "Nikhil Bansal",
      email: "instruments@stagetrack.edu",
      role: "MEMBER",
      department: "INSTRUMENTS",
      studentId: "TH-2026-501",
      phone: "+91 98111 20008",
      yearOfStudy: "3rd Year",
      bio: "Live tabla, acoustic guitar & dramatic underscore percussionist.",
      offset: [-8, 35],
    },
    {
      name: "Devika Rao",
      email: "instruments2@stagetrack.edu",
      role: "MEMBER",
      department: "INSTRUMENTS",
      studentId: "TH-2026-502",
      phone: "+91 98111 20009",
      yearOfStudy: "2nd Year",
      bio: "Flute, keyboard cues & live sound effects operator.",
      offset: [130, -40], // Outside building!
    },
    {
      name: "Arjun Malhotra",
      email: "social@stagetrack.edu",
      role: "MEMBER",
      department: "SOCIAL_MEDIA",
      studentId: "TH-2026-601",
      phone: "+91 98111 20010",
      yearOfStudy: "2nd Year",
      bio: "Rehearsal reels, poster design, Instagram coverage & trailer edits.",
      offset: [14, -18],
    },
  ];

  const createdUsers = {};
  const now = new Date();

  for (const u of usersSeed) {
    const pos = offsetCoord(area.latitude, area.longitude, u.offset[0], u.offset[1]);
    const dist = distanceMeters(area.latitude, area.longitude, pos.lat, pos.lng);
    const isInside = dist <= area.radiusMeters;

    const record = await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: {
        name: u.name,
        email: u.email,
        passwordHash: demoPasswordHash,
        role: u.role,
        department: u.department,
        studentId: u.studentId,
        phone: u.phone,
        yearOfStudy: u.yearOfStudy,
        bio: u.bio,
        qrToken: makeQrToken(u.studentId),
        lastLat: pos.lat,
        lastLng: pos.lng,
        lastDistanceM: dist,
        lastSeenAt: now,
        isInsideZone: isInside,
      },
    });
    createdUsers[u.email] = record;
  }

  const head = createdUsers["head@stagetrack.edu"];
  const existingSessions = await prisma.practiceSession.count();

  if (existingSessions === 0) {
    const todayStr = now.toISOString().slice(0, 10);
    const yesterday = new Date(now.getTime() - 86400000);
    const yesterdayStr = yesterday.toISOString().slice(0, 10);
    const threeDaysAgo = new Date(now.getTime() - 3 * 86400000);
    const threeDaysAgoStr = threeDaysAgo.toISOString().slice(0, 10);

    // Completed session 1
    const oldSession = await prisma.practiceSession.create({
      data: {
        title: "Script Reading & Department Blocking",
        practiceAreaId: area.id,
        createdById: head.id,
        date: threeDaysAgoStr,
        startTime: "16:30",
        endTime: "19:30",
        status: "COMPLETED",
        notes: "Initial staging walkthrough for Annual Festival Play.",
        createdAt: new Date(threeDaysAgo.setHours(16, 30, 0, 0)),
        closedAt: new Date(threeDaysAgo.setHours(19, 30, 0, 0)),
      },
    });

    // Completed session 2
    const yestSession = await prisma.practiceSession.create({
      data: {
        title: "Act I Technical Cue Run",
        practiceAreaId: area.id,
        createdById: head.id,
        date: yesterdayStr,
        startTime: "17:00",
        endTime: "20:00",
        status: "COMPLETED",
        notes: "Sound, lights, props, and quick-change costume timing run.",
        createdAt: new Date(yesterday.setHours(17, 0, 0, 0)),
        closedAt: new Date(yesterday.setHours(20, 0, 0, 0)),
      },
    });

    // Active session today
    const activeSession = await prisma.practiceSession.create({
      data: {
        title: "Annual Play — Act II Full Rehearsal",
        practiceAreaId: area.id,
        createdById: head.id,
        date: todayStr,
        startTime: "17:00",
        status: "ACTIVE",
        notes:
          "All 6 departments report inside Cultural Block B. QR check-in closes 20 mins after start.",
        createdAt: new Date(now.getTime() - 95 * 60000),
      },
    });

    const memberEmails = usersSeed
      .filter((u) => u.role === "MEMBER")
      .map((u) => u.email);

    // Seed historical attendance
    for (const email of memberEmails.slice(0, 8)) {
      const m = createdUsers[email];
      const inPos = offsetCoord(area.latitude, area.longitude, 10, 12);
      await prisma.attendance.create({
        data: {
          sessionId: oldSession.id,
          userId: m.id,
          department: m.department,
          status: "CHECKED_OUT",
          checkInAt: new Date(oldSession.createdAt.getTime() + 5 * 60000),
          checkInLat: inPos.lat,
          checkInLng: inPos.lng,
          checkInDistanceM: 15.6,
          checkInMethod: "QR_SCAN",
          checkOutAt: oldSession.closedAt,
          checkOutLat: inPos.lat,
          checkOutLng: inPos.lng,
          checkOutDistanceM: 15.6,
          checkOutReason: "SESSION_ENDED",
          checkedOutById: head.id,
          durationMins: 175,
        },
      });
    }

    for (const email of memberEmails) {
      const m = createdUsers[email];
      const inPos = offsetCoord(area.latitude, area.longitude, -12, 8);
      const isAuto = email === "property2@stagetrack.edu";
      const outPos = isAuto
        ? offsetCoord(area.latitude, area.longitude, 110, 80)
        : inPos;
      await prisma.attendance.create({
        data: {
          sessionId: yestSession.id,
          userId: m.id,
          department: m.department,
          status: isAuto ? "AUTO_LOGGED_OUT" : "CHECKED_OUT",
          checkInAt: new Date(yestSession.createdAt.getTime() + 4 * 60000),
          checkInLat: inPos.lat,
          checkInLng: inPos.lng,
          checkInDistanceM: 14.4,
          checkInMethod: "QR_SCAN",
          checkOutAt: isAuto
            ? new Date(yestSession.createdAt.getTime() + 82 * 60000)
            : yestSession.closedAt,
          checkOutLat: outPos.lat,
          checkOutLng: outPos.lng,
          checkOutDistanceM: isAuto ? 136.0 : 14.4,
          checkOutReason: isAuto ? "EXITED_GEOFENCE" : "HEAD_MANUAL",
          checkedOutById: isAuto ? null : head.id,
          durationMins: isAuto ? 78 : 176,
        },
      });
    }

    // Seed active session attendance (some inside, 1 auto-logged out, 1 head logged out, 1 not checked in yet)
    const activeEntries = [
      { email: "set@stagetrack.edu", mode: "IN", minsAgo: 88 },
      { email: "set2@stagetrack.edu", mode: "IN", minsAgo: 76 },
      { email: "property@stagetrack.edu", mode: "IN", minsAgo: 82 },
      { email: "property2@stagetrack.edu", mode: "AUTO_OUT", minsAgo: 80, outMinsAgo: 22 },
      { email: "costume@stagetrack.edu", mode: "IN", minsAgo: 70 },
      { email: "makeup@stagetrack.edu", mode: "IN", minsAgo: 62 },
      { email: "instruments@stagetrack.edu", mode: "IN", minsAgo: 85 },
      { email: "instruments2@stagetrack.edu", mode: "HEAD_OUT", minsAgo: 84, outMinsAgo: 18 },
      { email: "social@stagetrack.edu", mode: "IN", minsAgo: 55 },
      // costume2@stagetrack.edu left unchecked-in so Head can scan her right away!
    ];

    for (const item of activeEntries) {
      const m = createdUsers[item.email];
      const checkInAt = new Date(now.getTime() - item.minsAgo * 60000);
      const inPos = offsetCoord(area.latitude, area.longitude, 12, -14);
      const inDist = distanceMeters(area.latitude, area.longitude, inPos.lat, inPos.lng);

      if (item.mode === "IN") {
        await prisma.attendance.create({
          data: {
            sessionId: activeSession.id,
            userId: m.id,
            department: m.department,
            status: "CHECKED_IN",
            checkInAt,
            checkInLat: inPos.lat,
            checkInLng: inPos.lng,
            checkInDistanceM: inDist,
            checkInMethod: "QR_SCAN",
          },
        });
        await prisma.geofenceEvent.create({
          data: {
            sessionId: activeSession.id,
            userId: m.id,
            eventType: "CHECK_IN",
            latitude: inPos.lat,
            longitude: inPos.lng,
            distanceMeters: inDist,
            isInside: true,
            detail: `QR attendance marked inside ${area.name} (${inDist}m from center).`,
            createdAt: checkInAt,
          },
        });
      } else if (item.mode === "AUTO_OUT") {
        const outAt = new Date(now.getTime() - item.outMinsAgo * 60000);
        const outPos = offsetCoord(area.latitude, area.longitude, 95, 110);
        const outDist = distanceMeters(area.latitude, area.longitude, outPos.lat, outPos.lng);
        await prisma.attendance.create({
          data: {
            sessionId: activeSession.id,
            userId: m.id,
            department: m.department,
            status: "AUTO_LOGGED_OUT",
            checkInAt,
            checkInLat: inPos.lat,
            checkInLng: inPos.lng,
            checkInDistanceM: inDist,
            checkInMethod: "QR_SCAN",
            checkOutAt: outAt,
            checkOutLat: outPos.lat,
            checkOutLng: outPos.lng,
            checkOutDistanceM: outDist,
            checkOutReason: "EXITED_GEOFENCE",
            durationMins: item.minsAgo - item.outMinsAgo,
            notes: `Auto-logged out when GPS reached ${outDist}m (limit ${area.radiusMeters}m).`,
          },
        });
        await prisma.geofenceEvent.createMany({
          data: [
            {
              sessionId: activeSession.id,
              userId: m.id,
              eventType: "CHECK_IN",
              latitude: inPos.lat,
              longitude: inPos.lng,
              distanceMeters: inDist,
              isInside: true,
              detail: `QR attendance marked inside ${area.name} (${inDist}m).`,
              createdAt: checkInAt,
            },
            {
              sessionId: activeSession.id,
              userId: m.id,
              eventType: "AUTO_LOGOUT",
              latitude: outPos.lat,
              longitude: outPos.lng,
              distanceMeters: outDist,
              isInside: false,
              detail: `Member left building geofence (${outDist}m > ${area.radiusMeters}m). Auto-logged out.`,
              createdAt: outAt,
            },
          ],
        });
      } else if (item.mode === "HEAD_OUT") {
        const outAt = new Date(now.getTime() - item.outMinsAgo * 60000);
        const outPos = offsetCoord(area.latitude, area.longitude, 130, -40);
        const outDist = distanceMeters(area.latitude, area.longitude, outPos.lat, outPos.lng);
        await prisma.attendance.create({
          data: {
            sessionId: activeSession.id,
            userId: m.id,
            department: m.department,
            status: "CHECKED_OUT",
            checkInAt,
            checkInLat: inPos.lat,
            checkInLng: inPos.lng,
            checkInDistanceM: inDist,
            checkInMethod: "QR_SCAN",
            checkOutAt: outAt,
            checkOutLat: outPos.lat,
            checkOutLng: outPos.lng,
            checkOutDistanceM: outDist,
            checkOutReason: "HEAD_MANUAL",
            checkedOutById: head.id,
            durationMins: item.minsAgo - item.outMinsAgo,
            notes: "Excused early for evening music practical exam.",
          },
        });
        await prisma.geofenceEvent.createMany({
          data: [
            {
              sessionId: activeSession.id,
              userId: m.id,
              eventType: "CHECK_IN",
              latitude: inPos.lat,
              longitude: inPos.lng,
              distanceMeters: inDist,
              isInside: true,
              detail: `QR attendance marked inside ${area.name} (${inDist}m).`,
              createdAt: checkInAt,
            },
            {
              sessionId: activeSession.id,
              userId: m.id,
              eventType: "CHECK_OUT",
              latitude: outPos.lat,
              longitude: outPos.lng,
              distanceMeters: outDist,
              isInside: false,
              detail: `Manually logged out by Head (${head.name}). Excused early.`,
              createdAt: outAt,
            },
          ],
        });
      }
    }
  }

  console.log("Seed completed successfully!");
  console.log("Demo password for all accounts: demo1234");
  console.log("Head login: head@stagetrack.edu");
  console.log("Member logins: set@stagetrack.edu, property@stagetrack.edu, costume@stagetrack.edu, costume2@stagetrack.edu, makeup@stagetrack.edu, instruments@stagetrack.edu, social@stagetrack.edu");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
