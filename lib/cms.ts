import dbConnect from './mongodb';
import { CmsContent } from '@/models/CmsContent';
import type { CmsData } from './types';

const DEFAULT_CMS: CmsData = {
  header: {
    logo1: '/assets/images/logo1.png',
    logo2: '/assets/images/logo2.png',
    navLinks: [
      { id: 'nav-1', label: 'Home', href: '/', dropdown: [] },
      { id: 'nav-2', label: 'About', href: '/about-us', dropdown: [] },
      { id: 'nav-3', label: 'Locations', href: '/locations', dropdown: [] },
      { id: 'nav-4', label: 'Schedules', href: '/schedules', dropdown: [] },
      { id: 'nav-5', label: 'XStats', href: '/xstats', dropdown: [] },
      { id: 'nav-6', label: 'Contact Us', href: '/contact-us', dropdown: [] },
      // { id: 'nav-7', label: 'Shop Now', href: '#', dropdown: [] },
      // { id: 'nav-8', label: 'Resources', href: '/resources', dropdown: [] },
    ],
    ctaButtons: [
      { id: 'cta-1', label: 'Dashboard', href: '#', variant: 'primary' },
    ],
    socialLinks: [
      { id: 'social-1', platform: 'Facebook', url: '#', iconClass: 'fa-brands fa-facebook-f' },
      { id: 'social-2', platform: 'Twitter', url: '#', iconClass: 'fa-brands fa-twitter' },
      { id: 'social-3', platform: 'Instagram', url: '#', iconClass: 'fa-brands fa-instagram' },
      { id: 'social-4', platform: 'YouTube', url: '#', iconClass: 'fa-brands fa-youtube' },
    ],
  },
  footer: {
    logo: '/assets/images/white-logo.png',
    description: 'Lorem Ipsum is simply dummy text of the printing and typesetting industry.',
    socialLinks: [
      { id: 'social-1', platform: 'Facebook', url: '#', iconClass: 'fa-brands fa-facebook-f' },
      { id: 'social-2', platform: 'Twitter', url: '#', iconClass: 'fa-brands fa-twitter' },
      { id: 'social-3', platform: 'Instagram', url: '#', iconClass: 'fa-brands fa-instagram' },
    ],
    contactInfo: {
      phone: '91+ 920565214',
      email: 'xflag@mail.com',
      address: '45, 1st Floor, New York, USA',
    },
    navColumns: [
      {
        id: 'col-1',
        title: 'Home',
        links: [
          { id: 'fc-1-1', label: 'XStats', href: '/xstats' },
          { id: 'fc-1-2', label: 'Locations', href: '/locations' },
          { id: 'fc-1-3', label: 'Store', href: '#' },
          { id: 'fc-1-4', label: 'Media', href: '#' },
        ],
      },
      {
        id: 'col-2',
        title: 'About XFF',
        links: [
          { id: 'fc-2-1', label: 'History', href: '#' },
          { id: 'fc-2-2', label: 'Testimonials', href: '#' },
          { id: 'fc-2-3', label: 'News Contact', href: '#' },
          { id: 'fc-2-4', label: 'XFF', href: '#' },
        ],
      },
      {
        id: 'col-3',
        title: 'Info',
        links: [
          { id: 'fc-3-1', label: 'Expansion Opps', href: '#' },
          { id: 'fc-3-2', label: 'Rules & Policies', href: '#' },
          { id: 'fc-3-3', label: 'Waivers', href: '#' },
        ],
      },
    ],
  },
  homepage: {
    banners: [
      {
        id: 'banner-1',
        image: '/assets/images/banner1.jpg',
        title: 'Experience the Power & Passion of FLAG FOOTBALL',
        subtitle: 'The only League Spanning Coast to Coast.',
        ctaText: 'National Tournaments',
        ctaLink: '/national-tournaments',
      },
      {
        id: 'banner-2',
        image: '/assets/images/banner1.jpg',
        title: 'Experience the Power & Passion of FLAG FOOTBALL',
        subtitle: 'The only League Spanning Coast to Coast.',
        ctaText: 'National Tournaments',
        ctaLink: '/national-tournaments',
      },
      {
        id: 'banner-3',
        image: '/assets/images/banner1.jpg',
        title: 'Experience the Power & Passion of FLAG FOOTBALL',
        subtitle: 'The only League Spanning Coast to Coast.',
        ctaText: 'National Tournaments',
        ctaLink: '/national-tournaments',
      },
    ],
    successSection: {
      title: 'Success in Numbers',
      stats: [
        { id: 'stat-1', number: '18+', label: 'YEARS OF EXPERIENCE' },
        { id: 'stat-2', number: '58+', label: 'Seasons' },
        { id: 'stat-3', number: '1000+', label: 'Games Played' },
        { id: 'stat-4', number: '800+', label: 'All -time Players' },
      ],
    },
    stripBanner: {
      image: '/assets/images/strip-banner1.jpg',
      ctaText: 'Register now',
      ctaLink: '#',
    },
    matchHighlights: {
      title: 'match highlights',
      images: [
        { id: 'mh-1', image: '/assets/images/g1.jpg' },
        { id: 'mh-2', image: '/assets/images/g2.jpg' },
        { id: 'mh-3', image: '/assets/images/g3.jpg' },
        { id: 'mh-4', image: '/assets/images/g4.jpg' },
      ],
    },
    featuredLocations: {
      title: 'Featured LOCATIONS',
      locations: [
        // locationName matches org.locations[].locationName from the flagmagMVP API (case-insensitive)
        // featured=true means this location appears on the homepage (max 4 recommended)
        { id: 'loc-1',  locationName: 'Beverly Field',  image: '/assets/images/location-img.jpg', title: 'Beverly Field',  address: 'Beverly, MA',       link: '/location-details', featured: true  },
        { id: 'loc-2',  locationName: 'Chino',          image: '/assets/images/location-img.jpg', title: 'Chino',          address: 'Chino, CA',         link: '/location-details', featured: true  },
        { id: 'loc-3',  locationName: 'Irvine',         image: '/assets/images/location-img.jpg', title: 'Irvine',         address: 'Irvine, CA',        link: '/location-details', featured: true  },
        { id: 'loc-4',  locationName: 'Mira Mesa',      image: '/assets/images/location-img.jpg', title: 'Mira Mesa',      address: 'San Diego, CA',     link: '/location-details', featured: true  },
        { id: 'loc-5',  locationName: 'North Park',     image: '/assets/images/location-img.jpg', title: 'North Park',     address: 'San Diego, CA',     link: '/location-details', featured: false },
        { id: 'loc-6',  locationName: 'Oceanside',      image: '/assets/images/location-img.jpg', title: 'Oceanside',      address: 'Oceanside, CA',     link: '/location-details', featured: false },
        { id: 'loc-7',  locationName: 'Pomona',         image: '/assets/images/location-img.jpg', title: 'Pomona',         address: 'Pomona, CA',        link: '/location-details', featured: false },
        { id: 'loc-8',  locationName: 'Poway',          image: '/assets/images/location-img.jpg', title: 'Poway',          address: 'Poway, CA',         link: '/location-details', featured: false },
        { id: 'loc-9',  locationName: 'Riverside',      image: '/assets/images/location-img.jpg', title: 'Riverside',      address: 'Riverside, CA',     link: '/location-details', featured: false },
        { id: 'loc-10', locationName: 'Temecula',       image: '/assets/images/location-img.jpg', title: 'Temecula',       address: 'Temecula, CA',      link: '/location-details', featured: false },
      ],
      ctaText: 'VIEW ALL LOCATIONS',
      ctaLink: '/locations',
    },
    scoreboardSection: {
      title: 'League Scoreboard',
      description: 'Lorem Ipsum is simply dummy text of the printing and typesetting industry.',
      ctaText: 'VIEW MORE',
      ctaLink: '#',
    },
    differenceSection: {
      title: 'The Difference We Deliver',
      subtitle: 'Experience, energy, and excellence in every match',
      items: [
        { id: 'diff-1', icon: '/assets/images/d1.png', title: 'Professional Game Management', description: 'Every match is organized with expert planning, from scheduling to scorekeeping.' },
        { id: 'diff-2', icon: '/assets/images/d2.png', title: 'Fair Play & Safety First', description: 'Certified referees and strict safety standards ensure every player enjoys the game.' },
        { id: 'diff-3', icon: '/assets/images/d3.png', title: 'Top-Class Facilities', description: 'We provide premium fields, quality gear, and smooth logistics for every event.' },
        { id: 'diff-4', icon: '/assets/images/d4.png', title: 'Community & Team Spirit', description: 'We bring players together — building friendships, sportsmanship, and a growing Flag Football community.' },
      ],
      ctaText: 'Read MORE',
      ctaLink: '#',
    },
    sponsorsSection: {
      title: 'Sponsors',
      sponsors: [
        { id: 'sponsor-1', image: '/assets/images/s1.jpg' },
        { id: 'sponsor-2', image: '/assets/images/s2.jpg' },
        { id: 'sponsor-3', image: '/assets/images/s3.jpg' },
        { id: 'sponsor-4', image: '/assets/images/s4.jpg' },
        { id: 'sponsor-5', image: '/assets/images/s5.jpg' },
      ],
      ctaText: 'Want to Sponsor ?',
      ctaLink: '#',
    },
    newsSection: {
      title: 'League News and Updates',
      cards: [
        { id: 'news-1', image: '/assets/images/blog1.jpg', title: 'MENS LEAGUE - CASH COUNTIES XXI!', text: 'Cash counties xxi! Come join the longest running flag league in the us! 10 stated games!', link: '#' },
        { id: 'news-2', image: '/assets/images/blog2.jpg', title: 'SD Womens', text: "Hello Ladies! Come join XFlagFootballs Saturday Women's league in North Park on a turf field!", link: '#' },
        { id: 'news-3', image: '/assets/images/blog3.jpg', title: 'MENS LEAGUE - CASH COUNTIES XXI!', text: 'Cash counties xxi! Come join the longest running flag league in the us! 10 stated games!', link: '#' },
        { id: 'news-4', image: '/assets/images/blog4.jpg', title: 'Women’s North Park', text: 'Cash counties xxi! Come join the longest running flag league in the us! 10 stated games!', link: '#' },
      ],
    },
    testimonialsSection: {
      title: 'What Our Players Say',
      testimonials: [
        { id: 'test-1', rating: 5, text: 'Best Flag Football Ever! Best Flag Football Ever! Best Flag Football Ever! Best Flag Football Ever! Best Flag Football Ever!', authorImage: '/assets/images/t1.png', authorName: 'John Flores', date: 'Aug 20, 2020' },
        { id: 'test-2', rating: 5, text: 'Best Flag Football Ever! Best Flag Football Ever! Best Flag Football Ever! Best Flag Football Ever! Best Flag Football Ever!', authorImage: '/assets/images/t1.png', authorName: 'John Flores', date: 'Aug 20, 2020' },
      ],
    },
  },
};

export const DEFAULT_HOMEPAGE = DEFAULT_CMS.homepage as NonNullable<CmsData['homepage']>;

// Documents saved before a homepage section gained fields (e.g. news cards)
// still load with the new defaults filled in, so the page never breaks.
function withHomepageDefaults(stored: CmsData['homepage'] | undefined): NonNullable<CmsData['homepage']> {
  if (!stored) return DEFAULT_HOMEPAGE;
  return {
    ...DEFAULT_HOMEPAGE,
    ...stored,
    newsSection: { ...DEFAULT_HOMEPAGE.newsSection, ...stored.newsSection },
  };
}

export async function readCmsData(): Promise<CmsData> {
  try {
    await dbConnect();
    const doc = await CmsContent.findOne({ type: 'global_cms' }).lean();
    if (doc && doc.data) {
      const parsed = doc.data as Partial<CmsData>;
      return {
        header: parsed.header || DEFAULT_CMS.header,
        footer: parsed.footer || DEFAULT_CMS.footer,
        homepage: withHomepageDefaults(parsed.homepage),
      } as CmsData;
    }
    return DEFAULT_CMS;
  } catch (err) {
    console.error('Failed to read CMS data from DB:', err);
    return DEFAULT_CMS;
  }
}

export async function writeCmsData(data: CmsData): Promise<void> {
  try {
    await dbConnect();
    await CmsContent.findOneAndUpdate(
      { type: 'global_cms' },
      { data },
      { upsert: true, new: true }
    );
  } catch (err) {
    console.error('Failed to write CMS data to DB:', err);
    throw err;
  }
}
