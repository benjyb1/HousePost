import Link from 'next/link'
import Image from 'next/image'
import type { Metadata } from 'next'
import { Logo } from '@/components/brand/Logo'
import { LandRegistryAttribution } from '@/components/layout/LandRegistryAttribution'
import { TradeRoller } from '@/components/marketing/home/TradeRoller'
import { MonthMap } from '@/components/marketing/home/MonthMap'
import { DemoLoop } from '@/components/marketing/home/DemoLoop'
import { HeroLookup } from '@/components/marketing/home/HeroLookup'
import styles from '@/components/marketing/home/home.module.css'
// Static imports give the photos hashed URLs, so browsers and the CDN can
// cache them for good.
import doorLilac from '@/public/home/door-lilac.jpg'

// Trade terms live in the title/description so queries like
// "leads for builders" / "leads for plumbers" have something to match.
export const metadata: Metadata = {
  title: 'Tactical marketing for builders, plumbers, electricians & more | Housepost',
  description:
    'Target newly moved-in homeowners near you. Housepost finds the homes that have just sold near your office and posts your postcard to the ones you pick. £15 a month.',
}

function Tick() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  )
}

// Freddie's sections, in his order of 7 Dec 2026, in Paper's design language:
// hero (with the homes-sold lookup), how it works, the rolling line, pricing,
// the renovation stat with the map, sign up.
export default function HomePage() {
  return (
    <div className={styles.page}>
      <nav className={styles.nav} aria-label="Main">
        <Link href="/" aria-label="Housepost home"><Logo /></Link>
        <div className={styles.navLinks}>
          <a className={styles.wide} href="#how">How it works</a>
          <a className={styles.wide} href="#pricing">Pricing</a>
          <Link href="/login">Log in</Link>
          <Link className={`${styles.btn} ${styles.btnSm}`} href="/signup">Sign up</Link>
        </div>
      </nav>

      <main>
        {/* 1. hero: the title on the left, the homes-sold lookup on the right */}
        <section className={styles.hero} aria-labelledby="hero-h">
          <div>
            <h1 className={styles.heroH} id="hero-h">
              Target newly <span className={styles.nw}>moved-in</span> homeowners near&nbsp;you.
            </h1>
            <p className={styles.heroP}>Send your postcard to nearby just-sold homes every month.</p>
            <div className={styles.ctaRow}>
              <Link className={`${styles.btn} ${styles.solid}`} href="/signup">Start for £15 a month</Link>
              <a className={styles.textLink} href="#how">See how it works</a>
            </div>
          </div>
          <HeroLookup />
        </section>

        {/* 2. how it works */}
        <section className={styles.how} id="how" aria-labelledby="how-h">
          <DemoLoop />
          <div>
            <h2 className={styles.secH} id="how-h">How it works</h2>
            <ol className={styles.howSteps}>
              <li><span className={styles.n}>1</span><div><b>Create your postcard</b><span className={styles.d}>Upload your own or use one of our easily customisable designs.</span></div></li>
              <li><span className={styles.n}>2</span><div><b>Set your patch</b><span className={styles.d}>Enter your postcode, how far you&rsquo;re willing to travel and the types of homes you want to reach.</span></div></li>
              <li><span className={styles.n}>3</span><div><b>Pick your targets</b><span className={styles.d}>New homeowners appear every month. Just choose the ones you want to target and click send.</span></div></li>
              <li className={styles.rest}><span className={styles.n} aria-hidden="true" /><div><b>We handle the rest</b><span className={styles.d}>We print and post your card, updating you along the way.</span></div></li>
            </ol>
          </div>
        </section>

        {/* 3. the rolling line, on its own */}
        <section className={styles.rollSec} aria-label="Who Housepost is for">
          <TradeRoller />
        </section>

        {/* 4. pricing, the same width as the rest of the page */}
        <section className={styles.pricing} id="pricing" aria-labelledby="price-h">
          <div className={styles.pricingCard}>
            <div className={styles.pricingBody}>
              <h2 className={styles.price} id="price-h">£15 a month</h2>
              <p>Five postcards included every month, printed and posted. Extra cards are £1.50 each.</p>
              <ul className={styles.ticks}>
                <li><Tick />Fresh leads monthly</li>
                <li><Tick />Cancel anytime</li>
              </ul>
              <div className={styles.ctaRow}>
                <Link className={`${styles.btn} ${styles.solid}`} href="/signup">Start for £15 a month</Link>
              </div>
            </div>
            <div className={styles.pricingPhoto}>
              <Image src={doorLilac} alt="A lilac front door under a fanlight" fill sizes="(max-width: 899px) 100vw, 40vw" />
            </div>
          </div>
        </section>

        {/* 5. why it works: the renovation stat beside the month-by-month map */}
        <section className={styles.reel} aria-labelledby="reel-h">
          <div>
            <h2 className={styles.secH} id="reel-h">Almost half of all homebuyers renovate within 1&nbsp;year</h2>
            <p className={styles.secP}>Reach them first with our automated postcard campaigns.</p>
            <p className={styles.srcNote}>Zoopla/Opinium (7 Feb 2025)</p>
          </div>
          <MonthMap />
        </section>

        {/* 6. sign up, on navy so it stands apart */}
        <section className={styles.cta} aria-labelledby="cta-h">
          <div className={styles.ctaIn}>
            <h2 id="cta-h">Be the first name through their door.</h2>
            <div className={styles.ctaSide}>
              <Link className={`${styles.btn} ${styles.onBand}`} href="/signup">Sign up today</Link>
              <span>£15 a month. Cancel anytime.</span>
            </div>
          </div>
        </section>
      </main>

      <footer className={styles.foot}>
        <span>© 2026 Housepost</span>
        <nav aria-label="Footer">
          <Link href="/help">Help</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/opt-out">Opt out of mail</Link>
          <Link href="/login">Log in</Link>
        </nav>
        <div className={styles.lic}>
          <LandRegistryAttribution className="" />
          <p>Photos from Unsplash. Videos from Pexels.</p>
        </div>
      </footer>
    </div>
  )
}
