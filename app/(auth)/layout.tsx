import Image from 'next/image'
import Link from 'next/link'
import { Logo } from '@/components/brand/Logo'
import { SiteFooter } from '@/components/layout/SiteFooter'
import s from './auth.module.css'
import montagePoster from '@/public/auth/login-poster.jpg'

// Sign in, sign up and the password pages share this: a slow montage of rooms
// and the homepage's line on one side, the form on the other. On a phone the
// video becomes a short band above the form.
//
// The montage (Freddie, 7 Dec 2026) is ten clips by Owen Mathias from Pexels,
// 4s each with 1s fades, 40s in all, and the last frame runs straight into the
// first. Neighbouring clips differ in room, pan direction and how close the
// camera is. Phones get the 720p cut. The poster is the first frame, drawn by
// next/image underneath, so the page looks right before the video arrives and
// stays still for anyone who has asked for less motion.
// Nothing here reads the request, so these pages are built once, not on every
// visit.
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={s.page}>
      <div className={s.photo}>
        <Image src={montagePoster} alt="" fill priority quality={65} sizes="(max-width: 899px) 100vw, 48vw" />
        <video className={s.video} autoPlay muted loop playsInline preload="auto" aria-hidden="true">
          <source src="/auth/login-montage-720.mp4" type="video/mp4" media="(max-width: 899px)" />
          <source src="/auth/login-montage.mp4" type="video/mp4" />
        </video>
        <div className={s.scrim} />
        <div className={s.photoIn}>
          <Link href="/" aria-label="Housepost home" className={s.logo}><Logo /></Link>
          <div>
            <p className={s.strap}>
              Target newly <span className={s.nw}>moved-in</span> homeowners near&nbsp;you.
            </p>
            <p className={s.sub}>Every month we find the homes that have just sold near you. You pick the ones worth a card and we post it.</p>
          </div>
        </div>
      </div>
      <div className={s.side}>
        <div className={s.formWrap}>
          <div className={s.form}>{children}</div>
        </div>
        <SiteFooter variant="portal" />
      </div>
    </div>
  )
}
