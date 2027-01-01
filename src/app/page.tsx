"use client";

import dynamic from 'next/dynamic';

const LandingPage = dynamic(() => import('../components/layout/LandingPage'), {
  ssr: false,
  loading: () => (
    <div className="h-screen bg-[#09090C] flex items-center justify-center">
      <div className="w-7 h-7 border-2 border-white/10 border-t-[#6D7CFF] rounded-full animate-spin" />
    </div>
  ),
});

export default function Home() {
  return <LandingPage />;
}
