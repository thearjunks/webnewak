// Listing pages stay in scope; individual articles and disclosures do not.
export function exclusionReason(value) {
 const url=new URL(value,"https://www.stc.com.kw");
 if(!["www.stc.com.kw","stc.com.kw"].includes(url.hostname))return "External or non-production host";
 if(/\/(?:news|disclosure)\/[^/]+/i.test(url.pathname))return "News or disclosure detail excluded by request";
 if(/^\/(?:en|ar)\/[345]\d\d\/?$/.test(url.pathname))return "HTTP error demonstration route";
 return null;
}
