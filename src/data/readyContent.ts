import readyData from './readyContent.json';
import sgCalendarData from './sgCalendarPack.json';
import { ReadyPost, SgCalendarPost, Slide } from '../types';

export const READY_POSTS: ReadyPost[] = readyData as ReadyPost[];
export const SG_CALENDAR_POSTS: SgCalendarPost[] = sgCalendarData as SgCalendarPost[];

export const READY_CONTENT_SECTIONS: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'All Topics' },
  { id: 'brand', label: 'Handmade Story' },
  { id: 'start', label: 'Starting Cloth' },
  { id: 'fit', label: 'Fit & Flow' },
  { id: 'care', label: 'Washing & Care' },
  { id: 'questions', label: 'Most Asked' },
  { id: 'small', label: 'Small Switches' },
  { id: 'orders', label: 'Custom Orders' },
  { id: 'events', label: 'Pop-Ups & Events' },
  { id: 'posters', label: 'Posters' },
  { id: 'quotes', label: 'Quotes' }
];

export const SG_CALENDAR_PARTS: Array<{ id: string; label: string }> = [
  { id: 'all', label: `All (${SG_CALENDAR_POSTS.length})` },
  { id: 'Month 2: Singapore-Flavoured Calendar', label: 'SG 30-Day Calendar' },
  { id: 'Month 1', label: 'Month 1 Foundation' },
  { id: 'Bonus: Customer-Story Inspired Posts', label: 'Customer Stories' }
];

export function readyPostToSlides(post: ReadyPost, handle = '@wonderpads'): Slide[] {
  const timestamp = Date.now();
  if (post.slides && post.slides.length > 0) {
    const slides: Slide[] = [
      {
        id: `rc-${post.id}-cover-${timestamp}`,
        slideNumber: 1,
        type: 'hook',
        eyebrow: READY_CONTENT_SECTIONS.find((s) => s.id === post.librarySection)?.label.toUpperCase() || 'WONDER PADS',
        title: post.hook || post.title,
        body: post.imageText && post.imageText !== post.title ? post.imageText : 'Swipe through for honest, practical cloth pad guidance.',
        highlightWords: [],
        bgType: 'theme',
        footerHandle: handle,
        styleKitId: post.kitId
      },
      ...post.slides.map((s, idx) => ({
        id: `rc-${post.id}-${idx + 2}-${timestamp}`,
        slideNumber: idx + 2,
        type: 'content' as const,
        eyebrow: `SLIDE 0${idx + 1}`,
        title: s.title || `Point ${idx + 1}`,
        body: s.body || '',
        highlightWords: [],
        bgType: 'theme' as const,
        footerHandle: handle
      }))
    ];

    slides.push({
      id: `rc-${post.id}-cta-${timestamp}`,
      slideNumber: slides.length + 1,
      type: 'cta',
      eyebrow: 'WONDER PADS',
      title: 'Save this for your next cycle',
      body: `Follow ${handle} or visit wonder-pads.com to explore handmade reusable pads.`,
      highlightWords: [],
      bgType: 'theme',
      footerHandle: handle,
      ctaGoalId: post.cta || 'save'
    });

    return slides.map((s, i) => ({ ...s, slideNumber: i + 1 }));
  }

  // Single post -> 1 crisp cover/content slide
  const bodyParagraphs = (post.caption || '').split(/\n\s*\n/).slice(1).join('\n\n').trim();
  return [
    {
      id: `rc-${post.id}-single-${timestamp}`,
      slideNumber: 1,
      type: 'hook',
      eyebrow: READY_CONTENT_SECTIONS.find((s) => s.id === post.librarySection)?.label.toUpperCase() || 'WONDER PADS',
      title: post.imageText || post.title,
      body: bodyParagraphs.slice(0, 260) || post.hook || '',
      highlightWords: [],
      bgType: 'theme',
      footerHandle: handle
    }
  ];
}

export function sgCalendarPostToSlides(post: SgCalendarPost, handle = '@wonderpads'): Slide[] {
  const timestamp = Date.now();
  if (post.slides && post.slides.length > 0) {
    return post.slides.map((raw, idx) => {
      const lines = raw.split('\n').map((l) => l.trim()).filter(Boolean);
      const title = lines[0] || (idx === 0 ? post.title : `Slide ${idx + 1}`);
      const body = lines.slice(1).join('\n') || (idx === 0 ? post.hook || '' : '');
      const isFirst = idx === 0;
      const isLast = idx === post.slides.length - 1 && post.slides.length > 2;
      return {
        id: `sg-${post.id}-${idx + 1}-${timestamp}`,
        slideNumber: idx + 1,
        type: isFirst ? 'hook' : isLast ? 'cta' : 'content',
        eyebrow: isFirst ? post.format.toUpperCase() : isLast ? 'TAKE ACTION' : `SLIDE 0${idx}`,
        title,
        body,
        highlightWords: [],
        bgType: 'theme',
        footerHandle: handle
      };
    });
  }

  return [
    {
      id: `sg-${post.id}-1-${timestamp}`,
      slideNumber: 1,
      type: 'hook',
      eyebrow: post.format.toUpperCase(),
      title: post.hook || post.title,
      body: post.cta || post.caption.split('\n\n')[0] || '',
      highlightWords: [],
      bgType: 'theme',
      footerHandle: handle
    }
  ];
}
