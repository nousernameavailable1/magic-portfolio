import type { About, Blog, Gallery, Home, Person, Social, Work } from "@/types";

const person: Person = {
  firstName: "Talal",
  lastName: "Kadli",
  name: "Talal Kadli",
  role: "Student",
  avatar: "/images/profilepic.png",
  email: "talal@kadli.org",
  location: "Asia/Dubai", // Expecting the IANA time zone identifier, e.g., 'Europe/Vienna'
  languages: ["English"], // optional: Leave the array empty if you don't want to display languages
  locale: "en", // BCP 47 language tag for the HTML lang attribute, e.g., 'en', 'ja', 'zh-TW'
};

const social: Social = [
  // Links are automatically displayed.
  // Register new icons in /src/resources/icons.ts.
  // Set essentials: true for links you want to show on the about page
  {
    name: "GitHub",
    icon: "github",
    link: "https://github.com/nousernameavailable1",
    essential: true,
  },
  {
    name: "LinkedIn",
    icon: "linkedin",
    link: "https://www.linkedin.com/company/once-ui/",
    essential: false,
  },
  {
    name: "Instagram",
    icon: "instagram",
    link: "https://www.instagram.com/once_ui/",
    essential: false,
  },
  {
    name: "Threads",
    icon: "threads",
    link: "https://www.threads.com/@once_ui",
    essential: false,
  },
  {
    name: "Email",
    icon: "email",
    link: `mailto:${person.email}`,
    essential: true,
  },
];

const home: Home = {
  path: "/",
  image: "/images/og/home.jpg",
  label: "Home",
  title: `${person.name}`,
  description: `Portfolio website showcasing my work as a ${person.role}`,
  featured: {
    display: true,
    href: "/projects/magic-portfolio",
  },
};

const about: About = {
  path: "/about",
  label: "About",
  title: `About – ${person.name}`,
  description: `Meet ${person.name}, ${person.role} from ${person.location}`,
  tableOfContent: {
    display: true,
    subItems: false,
  },
  avatar: {
    display: true,
  },
  intro: {
    display: true,
    title: "Introduction",
  },
  work: {
    display: true, // set to false to hide this section
    title: "Work Experience",
  },
  studies: {
    display: true, // set to false to hide this section
    title: "Studies",
  },
  technical: {
    display: true, // set to false to hide this section
    title: "Technical skills",
  },
};

const blog: Blog = {
  path: "/blog",
  label: "Blog",
  title: "Writing about absolutely nothing…",
  description: `Read what ${person.name} has been up to recently`,
  // Create new blog posts by adding a new .mdx file to app/blog/posts
  // All posts will be listed on the /blog route
};

const work: Work = {
  path: "/projects",
  label: "Projects",
  title: `Projects – ${person.name}`,
  description: `Design and dev projects by ${person.name}`,
  // Create new project pages by adding an .mdx file to app/projects/projects.
};

const gallery: Gallery = {
  path: "/gallery",
  label: "Gallery",
  title: `Photo gallery – ${person.name}`,
  description: `A photo collection by ${person.name}`,
  // Screen-optimized AVIF copies live here. Their untouched source masters are
  // retained in /public/images/gallery/originals with embedded metadata and are
  // excluded from the production Docker image.
  images: [
    {
      src: "/images/gallery/img_3581.avif",
      alt: "Rocky coastline beneath dramatic clouds",
      width: 1800,
      height: 3200,
    },
    {
      src: "/images/gallery/img_3629.avif",
      alt: "Rain droplets on green grass and leaves",
      width: 2400,
      height: 3200,
    },
    {
      src: "/images/gallery/img_3647.avif",
      alt: "A cliff rising above a bank of mist",
      width: 1800,
      height: 3200,
    },
    {
      src: "/images/gallery/img_3667.avif",
      alt: "Pebble beach between layered coastal cliffs",
      width: 3200,
      height: 2400,
    },
    {
      src: "/images/gallery/img_3676.avif",
      alt: "White stones on a beach beneath a cloudy sky",
      width: 1800,
      height: 3200,
    },
    {
      src: "/images/gallery/img_3682.avif",
      alt: "Clear rock pool surrounded by pale stones and cliffs",
      width: 2400,
      height: 3200,
    },
    {
      src: "/images/gallery/img_3739.avif",
      alt: "Layered rock formations above a narrow river",
      width: 3200,
      height: 2400,
    },
    {
      src: "/images/gallery/img_3746.avif",
      alt: "Lush greenery beneath a rugged rock overhang",
      width: 2400,
      height: 3200,
    },
    {
      src: "/images/gallery/img_3814.avif",
      alt: "View into a leafy tree canopy from the trunk",
      width: 3200,
      height: 2400,
    },
    {
      src: "/images/gallery/img_3824.avif",
      alt: "A herd of animals walking along a mountain road",
      width: 3200,
      height: 2400,
    },
    {
      src: "/images/gallery/img_2467.avif",
      alt: "Dubai skyline and Burj Khalifa at dusk",
      width: 3200,
      height: 2400,
    },
    {
      src: "/images/gallery/img_2529.avif",
      alt: "Sunset over a mountain lake with a rocky shoreline",
      width: 3200,
      height: 2400,
    },
  ],
};

export { person, social, home, about, blog, work, gallery };
