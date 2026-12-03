import type { HomeVisibility } from './cms/homeSections';

export interface DropdownItem {
  id: string;
  label: string;
  href: string;
}

export interface NavLink {
  id: string;
  label: string;
  href: string;
  dropdown: DropdownItem[];
}

export interface CtaButton {
  id: string;
  label: string;
  href: string;
  variant: 'primary' | 'info' | 'secondary' | 'dark' | 'light';
}

export interface FooterLink {
  id: string;
  label: string;
  href: string;
}

export interface FooterColumn {
  id: string;
  title: string;
  links: FooterLink[];
}

export interface HomepageBanner {
  id: string;
  image: string;
  title: string;
  subtitle: string;
  ctaText: string;
  ctaLink: string;
}

export interface SuccessStat {
  id: string;
  number: string;
  label: string;
}

export interface StripBanner {
  image: string;
  ctaText: string;
  ctaLink: string;
}

export interface MatchHighlight {
  id: string;
  image: string;
}

export interface FeaturedLocation {
  id: string;
  locationName: string; // must match org.locations[].locationName from the flagmagMVP API
  image: string;
  title: string;
  address: string;
  link: string;
  featured: boolean;    // true = show on homepage
  // Copied from the live FlagMag venue by the homepage editor.
  cityName?: string;
  stateAbbr?: string;
  countyName?: string;
}

export interface DifferenceItem {
  id: string;
  icon: string;
  title: string;
  description: string;
}

export interface Sponsor {
  id: string;
  image: string;
}

export interface NewsCard {
  id: string;
  image: string;
  title: string;
  text: string;
  link: string;
}

export interface Testimonial {
  id: string;
  rating: number; // 1-5
  text: string;
  authorImage: string;
  authorName: string;
  date: string;
}

export interface CmsData {
  header: {
    logo1: string;
    logo2: string;
    navLinks: NavLink[];
    ctaButtons: CtaButton[];
    socialLinks?: {
      id: string;
      platform: string;
      url: string;
      iconClass: string;
    }[];
  };
  footer: {
    logo: string;
    description: string;
    socialLinks: {
      id: string;
      platform: string;
      url: string;
      iconClass: string;
    }[];
    contactInfo: {
      phone: string;
      email: string;
      address: string;
    };
    navColumns: FooterColumn[];
  };
  homepage?: {
    visibility?: HomeVisibility;
    banners: HomepageBanner[];
    successSection: {
      title: string;
      stats: SuccessStat[];
    };
    stripBanner: StripBanner;
    matchHighlights: {
      title: string;
      images: MatchHighlight[];
    };
    featuredLocations: {
      title: string;
      locations: FeaturedLocation[];
      ctaText: string;
      ctaLink: string;
    };
    scoreboardSection: {
      title: string;
      description: string;
      ctaText: string;
      ctaLink: string;
    };
    differenceSection: {
      title: string;
      subtitle: string;
      items: DifferenceItem[];
      ctaText: string;
      ctaLink: string;
    };
    sponsorsSection: {
      title: string;
      sponsors: Sponsor[];
      ctaText: string;
      ctaLink: string;
    };
    newsSection: {
      title: string;
      cards: NewsCard[];
    };
    testimonialsSection: {
      title: string;
      testimonials: Testimonial[];
    };
  };
}
