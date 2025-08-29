'use client';
import { UserButton } from '@clerk/nextjs';
import { useEffect, useState } from 'react';

export default function ClientUserButton() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted ? <UserButton /> : null;
}
