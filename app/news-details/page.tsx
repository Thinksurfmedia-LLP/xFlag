import { permanentRedirect } from 'next/navigation';

// Old static article template. Articles now live at /news/<slug>.
export default function NewsDetails() {
  permanentRedirect('/news');
}
