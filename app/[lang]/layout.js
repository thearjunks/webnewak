import "../local.css";
import "../ai.css";
import "../ak.css";
import AnalyticsBridge from "../components/AnalyticsBridge";
export const metadata={title:"stc Kuwait — Local preview",robots:{index:false,follow:false}};
export default async function LanguageLayout({children,params}) {
 const {lang}=await params;
 return <html lang={lang==="ar"?"ar":"en"} dir={lang==="ar"?"rtl":"ltr"} suppressHydrationWarning><body>{children}<AnalyticsBridge/></body></html>;
}
