import "../local.css";
export const metadata={title:"stc Kuwait — Local preview",robots:{index:false,follow:false}};
export default function RootLayout({children}) {
 return <html lang="en" suppressHydrationWarning><body>{children}</body></html>;
}
