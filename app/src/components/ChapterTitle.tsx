import { topicLabel } from '../lib/topics'
import { chapterNames } from '../content/load'
import { useSettings } from '../state/store'
import type { QuestionLang } from '../content/types'

/**
 * Titre de chapitre selon la langue (réglage « Langue des questions » par défaut).
 * En FR : traduction du titre officiel, titre anglais officiel en petit dessous.
 */
export function ChapterTitle({
  chapter,
  subject = 'P2',
  lang,
  prefix = '',
  className = '',
  subClassName = 'text-xs font-normal text-muted',
}: {
  chapter: number
  subject?: string
  lang?: QuestionLang
  prefix?: string
  className?: string
  subClassName?: string
}) {
  const { questionLang } = useSettings()
  const { title, en } = chapterNames(chapter, subject, lang ?? questionLang)
  return (
    <span className={`flex min-w-0 flex-col ${className}`}>
      <span lang={en ? 'fr' : undefined}>
        {prefix}
        {title}
      </span>
      {en && (
        <span className={`mt-0.5 block ${subClassName}`} lang="en">
          {en}
        </span>
      )}
    </span>
  )
}

/** Libellé d'un thème de carte (`card.topic`) dans la langue du réglage. */
export function useTopicLabel(): (topic: string) => string {
  const { questionLang } = useSettings()
  return (topic: string) => topicLabel(topic, questionLang)
}
