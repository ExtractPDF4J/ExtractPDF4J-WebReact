import Brand from '../Brand.jsx'
import { useState } from 'react'
import { Github, BookOpen, Download, Shield, Boxes, ScanLine, FileText, ChevronRight, Copy } from 'lucide-react'

export default function ExtractPDF4JLanding(){
  const [copied, setCopied] = useState(false)
  const maven = `<dependency>
  <groupId>io.github.extractpdf4j</groupId>
  <artifactId>extractpdf4j-core</artifactId>
  <version>2.3.1</version>
</dependency>`

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(maven)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch (err) {
      console.error('Failed to copy to clipboard', err)
      alert('Failed to copy to clipboard')
    }
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 antialiased">
      <header className="sticky top-0 z-40 backdrop-blur supports-[backdrop-filter]:bg-neutral-950/70 border-b border-white/10">
        <div className="mx-auto max-w-7xl px-4 py-3 flex items-center justify-between">
          <Brand />
          <nav className="hidden md:flex items-center gap-6 text-sm text-neutral-300">
            <a href="#features" className="hover:text-white transition">Features</a>
            <a href="#install" className="hover:text-white transition">Install</a>
            <a href={'https://extractpdf4j.github.io/ExtractPDF4J/'} className="hover:text-white transition">Docs</a>
          </nav>
          <div className="flex items-center gap-2">
            <a href="#demo" className="rounded-xl bg-sky-500 px-3 py-2 text-sm font-semibold text-neutral-950">Try the demo</a>
            <a href="https://github.com/ExtractPDF4J/ExtractPDF4J" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 transition px-3 py-2 text-sm">
              <Github className="size-4" /> GitHub
            </a>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10">
          <div className="absolute -top-24 left-1/2 -translate-x-1/2 h-[36rem] w-[36rem] rounded-full bg-sky-500/20 blur-3xl" />
          <div className="absolute top-1/3 -left-32 h-72 w-72 rounded-full bg-fuchsia-500/10 blur-3xl" />
          <div className="absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-cyan-400/10 blur-3xl" />
        </div>
        <div className="mx-auto max-w-7xl px-4 py-20 md:py-28">
          <div className="mx-auto max-w-3xl text-center">
            <img src={import.meta.env.BASE_URL + 'brand/extractpdf4j-logo.png'} alt="ExtractPDF4J" width="160" height="160" className="mx-auto mb-6" />
            <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-neutral-300">
              JVM-native • Stream + Lattice + OCR <ChevronRight className="size-3" />
              <a href="#features" className="underline underline-offset-2 hover:text-white">See what’s inside</a>
            </p>
            <h1 className="mt-6 text-4xl md:text-6xl font-semibold tracking-tight">
              Extract tables from PDFs — <span className="bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">text or scanned</span> — in Java
            </h1>
            <p className="mt-5 text-neutral-300 text-lg md:text-xl">
              Turn PDF tables into structured data in Java. Extract rows from text-based and scanned documents, then use the results in your applications.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <a href="https://github.com/ExtractPDF4J/ExtractPDF4J" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-2xl bg-sky-500 px-5 py-3 font-medium text-neutral-900 shadow-lg hover:shadow-xl active:scale-[.99]">
                <Github className="size-5" /> Star on GitHub
              </a>
              <a href={'https://extractpdf4j.github.io/ExtractPDF4J/'} className="inline-flex items-center gap-2 rounded-2xl border border-white/15 px-5 py-3 font-medium hover:bg-white/10">
                <BookOpen className="size-5" /> Documentation
              </a>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-center text-sm text-neutral-400">
          Java 17+ • Apache 2.0 • PDFBox • Tesseract • OpenCV
        </div>
      </div>

      <section id="features" className="mx-auto max-w-7xl px-4 py-16 md:py-20">
        <div className="grid gap-6 md:grid-cols-3">
          <FeatureCard icon={<Boxes className="size-5" />} title="Stream & Lattice">
            Extract tables from text-based PDFs using text alignment or visible cell borders. Choose STREAM for spaced columns and LATTICE for ruled grids.
          </FeatureCard>
          <FeatureCard icon={<ScanLine className="size-5" />} title="OCR for Scans">
            Integrated OCR layer for image-based PDFs and noisy scans so your extraction doesn’t stop at vectors.
          </FeatureCard>
          <FeatureCard icon={<Shield className="size-5" />} title="Built for Java">
            Use the library in your Java applications, process selected pages, and export table data as CSV or JSON.
          </FeatureCard>
        </div>
      </section>

      <section id="install" className="mx-auto max-w-7xl px-4 pb-16">
        <div className="rounded-2xl border border-white/10 bg-gradient-to-b from-white/10 to-white/5 p-6 md:p-8">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <h3 className="text-xl font-semibold">Install (Maven)</h3>
            <button onClick={handleCopy} className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-3 py-2 text-sm hover:bg-white/10">
              <Copy className="size-4" /> {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>
          <pre className="mt-4 overflow-x-auto rounded-xl bg-neutral-900 p-4 text-sm text-neutral-200">{maven}</pre>
          <div className="mt-4 flex flex-wrap gap-2 text-sm text-neutral-300">
            <a href="https://github.com/ExtractPDF4J/ExtractPDF4J/releases" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 hover:bg-white/20"><Download className="size-4"/> Releases</a>
            <a href={'https://extractpdf4j.github.io/ExtractPDF4J/'} className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 hover:bg-white/20"><BookOpen className="size-4"/> Read the docs</a>
          </div>
        </div>
      </section>

      <section id="docs" className="mx-auto max-w-7xl px-4 pb-24">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-6 md:p-8">
          <div className="flex items-center gap-2"><FileText className="size-5 text-sky-400" /><h3 className="text-xl font-semibold">Documentation</h3></div>
          <p className="mt-3 text-neutral-300">Get started quickly with examples for Stream, Lattice, and OCR modes. Learn how to handle multi-page tables and complex layouts.</p>
          <div className="mt-5 grid gap-3 md:grid-cols-3">
            <DocLink title="Quick Start" href={'https://extractpdf4j.github.io/ExtractPDF4J/quickstart/'} />
            <DocLink title="Stream vs Lattice" href={'https://extractpdf4j.github.io/ExtractPDF4J/how-it-works/overview/'} />
            <DocLink title="OCR / Scanned PDFs" href={'https://extractpdf4j.github.io/ExtractPDF4J/how-it-works/ocr-stream/'} />
          </div>
        </div>
      </section>

      <footer className="border-t border-white/10">
        <div className="mx-auto max-w-7xl px-4 py-10 text-sm text-neutral-400 flex flex-col md:flex-row items-center justify-between gap-4">
          <p>© {new Date().getFullYear()} ExtractPDF4J • Apache-2.0</p>
          <div className="flex flex-wrap items-center gap-3">
            <a href="https://github.com/ExtractPDF4J/ExtractPDF4J-WebReact" target="_blank" rel="noopener noreferrer" className="hover:text-white">Web app source</a>
            <a href="https://github.com/ExtractPDF4J/ExtractPDF4J" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 hover:text-white"><Github className="size-4"/> GitHub</a>
            <a href={'https://extractpdf4j.github.io/ExtractPDF4J/'} className="inline-flex items-center gap-2 hover:text-white"><BookOpen className="size-4"/> Docs</a>
          </div>
        </div>
      </footer>
    </div>
  )
}

function FeatureCard({ icon, title, children}){
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
      <div className="flex items-center gap-2 text-sky-400">{icon}<span className="font-semibold text-white">{title}</span></div>
      <p className="mt-3 text-neutral-300 text-sm leading-relaxed">{children}</p>
    </div>
  )
}

function DocLink({ title, href }){
  return (
    <a href={href} className="group inline-flex items-center justify-between rounded-xl border border-white/10 bg-neutral-900 px-4 py-3 hover:bg-neutral-800">
      <span>{title}</span>
      <ChevronRight className="size-4 text-neutral-400 group-hover:text-white transition" />
    </a>
  )
}
