"use client"

import dynamic from "next/dynamic"

// Web MIDI and localStorage exist only in the browser, so the translator never prerenders.
const Translator = dynamic(() => import("@/components/translator/translator"), { ssr: false })

export default function Page() {
  return <Translator />
}
