'use client'

import Link from 'next/link'
import { FileArt, Lift, Postcard, Shelf } from './Postcard'
import s from './cards.module.css'

/** After "Use this card": the finished card, front and back side by side. */
export function CardSaved({
  front,
  back,
  onEditAgain,
  onDesigns,
}: {
  front: string
  back: string | null
  onEditAgain?: () => void
  onDesigns: () => void
}) {
  return (
    <>
      <h1 className={s.h1}>Your card is ready</h1>
      <p className={s.intro}>
        From now on this is the card that goes out when you send to a home. You can change it whenever you like.
      </p>
      <Shelf
        per={2}
        label="Your card"
        items={[
          {
            key: 'front',
            card: (
              <Lift rot={-0.6}>
                <Postcard front={<FileArt url={front} />} />
              </Lift>
            ),
            meta: <span className={s.name}>Front</span>,
          },
          {
            key: 'back',
            card: (
              <Lift rot={0.7}>
                <Postcard front={<FileArt url={back} />} />
              </Lift>
            ),
            meta: <span className={s.name}>Back</span>,
          },
        ]}
      />
      <div className={s.actsRow}>
        <Link href="/dashboard" className={s.btn}>
          Find homes to send it to
        </Link>
        {onEditAgain && (
          <button type="button" className={s.btnG} onClick={onEditAgain}>
            Edit it again
          </button>
        )}
        <button type="button" className={s.tbtn} onClick={onDesigns}>
          Back to Designs
        </button>
      </div>
    </>
  )
}
