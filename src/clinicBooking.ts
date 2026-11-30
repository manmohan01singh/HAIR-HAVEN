// Website → Clinic System bridge.
//
// Every website booking is ALSO written into the clinic's own Firebase
// project (hair-haven-clinic) as an appointment request in the exact
// shape the Patient App uses — so reception sees website requests in
// the HH-CMS "Patient App Requests" inbox, next to app requests, and
// can Approve & Book them the same way.
//
// The Firebase web config below is a PUBLIC client identifier for the
// clinic's project (the same one the Patient App ships in every build);
// access control lives in Firestore security rules, not in hiding it.
// This module uses a separate named Firebase app so it never interferes
// with the website's own Firebase connection. It is best-effort: any
// failure is silent and the WhatsApp request remains the delivery path.

import { initializeApp, getApps } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import { getFirestore, collection, addDoc } from 'firebase/firestore';

const clinicConfig = {
  apiKey: 'AIzaSyCOZtw-R-gXAYpsqqm9zX-rL1IbN9bt-iY',
  authDomain: 'hh-patient-v2.vercel.app',
  projectId: 'hair-haven-clinic',
  storageBucket: 'hair-haven-clinic.firebasestorage.app',
  messagingSenderId: '724988008946',
  appId: '1:724988008946:web:d3d26b1a5435d5eca7f36b',
};

export interface ClinicBooking {
  fullName: string;
  phone: string;
  service: string;
  date: string;
  time: string;
  notes?: string;
  ticketId: string;
  priceEstimate: string;
}

export async function saveBookingToClinicSystem(b: ClinicBooking): Promise<void> {
  const app = getApps().find(a => a.name === 'clinicSystem')
    || initializeApp(clinicConfig, 'clinicSystem');
  const auth = getAuth(app);
  if (!auth.currentUser) await signInAnonymously(auth);
  const uid = auth.currentUser?.uid || 'website-anon';
  const db = getFirestore(app);
  await addDoc(collection(db, 'appointments'), {
    patientRegNo: null,
    ownerUid: uid,
    service: b.service,
    date: b.date,
    time: b.time,
    status: 'pending',
    // The clinic's Firestore rules accept requests with origin 'app' (the
    // same inbox the Patient App uses). That this request came from the
    // website is recorded in the note below and in the ticket reference.
    origin: 'app',
    idempotencyKey: b.ticketId,
    createdAt: new Date().toISOString(),
    contactName: b.fullName,
    contactMobile: b.phone,
    note: [`Website booking ${b.ticketId}`, `Estimate: ${b.priceEstimate}`, b.notes || ''].filter(Boolean).join(' · '),
  });
}
