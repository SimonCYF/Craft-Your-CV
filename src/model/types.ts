/* The shape of a resume. Every template draws from this and nothing else. */

export type TemplateId = 'bold' | 'classic' | 'sidebar';

export interface Colors { main: string; accent: string; soft: string }
export interface LinkItem { label: string; url: string }
export interface Fact { label: string; value: string }
export interface Point { title: string; desc: string; stack: string; bullets: string[] }
/** logo: a small organisation icon (data: URL). bullets: short one-line points under the entry. */
export interface TimelineItem { title: string; org: string; when: string; where: string; body: string; logo: string; bullets: string[]; points: Point[] }
export interface LevelItem { name: string; label: string; level: number }   // level 0 (no dots) to 5
export interface GalleryItem { image: string; caption: string }
export type PageLimit = 0 | 1 | 2;
export type Scale = 'small' | 'normal' | 'large' | 'xlarge';
export interface TagGroup { name: string; items: string[] }
export interface ListItem { name: string; url: string; meta: string; desc: string }

interface SectionBase { id: string; title: string; note: string }
/** A paragraph, with optional short facts beside it (About, Summary, Objective). */
export interface TextSection extends SectionBase { type: 'text'; lead: string; body: string; facts: Fact[] }
/** Dated entries, each with optional sub-points (Experience, Education, Volunteering). */
export interface TimelineSection extends SectionBase { type: 'timeline'; items: TimelineItem[] }
/** Groups of short labels (Skills, Languages, Tools). */
export interface TagsSection extends SectionBase { type: 'tags'; groups: TagGroup[] }
/** A list of named things, each with an optional link (Certifications, Projects, Awards). */
export interface LinksSection extends SectionBase { type: 'links'; items: ListItem[] }

/** Named things with a level out of five (Languages, Tools). */
export interface LevelsSection extends SectionBase { type: 'levels'; items: LevelItem[] }
/** Pictures with captions (Portfolio, Certificates, Event photos). */
export interface GallerySection extends SectionBase { type: 'gallery'; items: GalleryItem[] }

export type Section = TextSection | TimelineSection | TagsSection | LinksSection | LevelsSection | GallerySection;
export type SectionType = Section['type'];

export interface Profile {
  fullName: string;
  title: string;      // short job title
  headline: string;   // one line under the name
  summary: string;    // one or two sentences
  location: string;
  email: string;
  phone: string;
  photo: string;      // data: URL (stored inside the file) or a web address
  links: LinkItem[];
  footerNote: string;
  qrUrl: string;      // web address the QR code opens (empty = no QR code)
  qrLabel: string;    // small text beside the code
}

export interface Resume {
  version: 2;
  profile: Profile;
  style: {
    template: TemplateId; colors: Colors; scale: Scale;
    /** language of the fixed words in the downloaded file */ lang: string;
    /** page limit for the printed PDF: 0 = no limit, 1 or 2 = shrink the text until it fits */ pages: PageLimit;
    /** shrink factor (0.6 to 1) the editor worked out to meet `pages`; 1 when there is no limit */ fit: number;
  };
  sections: Section[];
}

export type QuickStep = 'Your details' | 'Experience' | 'Education' | 'Skills';

/** A resume as kept in "My resumes" in this browser. */
export interface StoredResume {
  id: string; name: string; updatedAt: number; resume: Resume;
  quickStep?: QuickStep | null;
  /** Set on a tailored version: the master resume it was made from, and the role it targets. */
  masterId?: string; target?: string; jobAdvert?: string;
}
