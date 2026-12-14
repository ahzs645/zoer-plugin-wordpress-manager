export type ExtensionKind = "plugin" | "theme";
export interface RepositoryPluginLink {repoId:string;siteId:string;slug:string;folder:string;kind?:ExtensionKind;id?:string}
/** `links`: every link of the repository (Zoer builds with several links per repository). */
export interface SiteRepositorySource {id:string;name:string;linked:boolean;link:RepositoryPluginLink|null;links?:RepositoryPluginLink[]}
export const linksOf=(source:SiteRepositorySource)=>source.links??(source.link?[source.link]:[]);
/** Links saved before themes were supported have no kind: they are plugin links. */
export const linkKind=(link:{kind?:ExtensionKind}):ExtensionKind=>link.kind??"plugin";
const isTarget=(link:RepositoryPluginLink,siteId:string,slug:string,kind:ExtensionKind)=>link.siteId===siteId&&link.slug===slug&&linkKind(link)===kind;
/**
 * A plugin's or theme's repository choice must never silently reuse another site's link. A repository
 * linked only to other folders of this site can add this one (a theme and its companion plugin), and a
 * repository that already develops exactly this site folder is kept even when it also has links on other
 * sites; repositories linked elsewhere for anything else are left out.
 */
export function sourcesForPlugin(sources:SiteRepositorySource[],siteId:string,slug:string,kind:ExtensionKind="plugin") {
 return sources.filter(source=>{const links=linksOf(source);return links.every(link=>link.siteId===siteId)||links.some(link=>isTarget(link,siteId,slug,kind));});
}
export function repositoryForPlugin(sources:SiteRepositorySource[],siteId:string,slug:string,selected:string|null,kind:ExtensionKind="plugin") {
 const available=sourcesForPlugin(sources,siteId,slug,kind);
 return available.find(source=>linksOf(source).some(link=>isTarget(link,siteId,slug,kind)))?.id
  ??available.find(source=>source.id===selected)?.id??null;
}
/** The installed folder is bound to a repository that develops exactly this site, kind and slug. */
export function isBoundTarget(sources:SiteRepositorySource[],siteId:string,slug:string,kind:ExtensionKind) {
 return sources.some(source=>linksOf(source).some(link=>isTarget(link,siteId,slug,kind)));
}
/**
 * How the link form saves. Every new link is added (`POST …/links`), also when the repository has no
 * links yet, so a link made meanwhile is never replaced. An edit names its exact link; only a single
 * legacy link without an id may be edited without one.
 */
export function linkSaveRequest(link:{id?:string}|null,adding:boolean,linkCount:number):{method:"POST";path:"/links"}|{method:"PUT";path:"";body:{linkId?:string}}|{error:string} {
 if(adding||!link)return {method:"POST",path:"/links"};
 if(link.id)return {method:"PUT",path:"",body:{linkId:link.id}};
 return linkCount<=1?{method:"PUT",path:"",body:{}}:{error:"This link has no id, so it can't be changed safely. Reload Development and try again."};
}
/** The repository and link that develop one installed plugin or theme folder of a site. */
export function sourceForInstalled(sources:SiteRepositorySource[],siteId:string,slug:string,kind:ExtensionKind) {
 for(const source of sources){const link=linksOf(source).find(link=>isTarget(link,siteId,slug,kind));if(link)return {source,link};}
 return null;
}
/** The repository already linked to this local site, so opening its Development tab shows it. */
export function repositoryLinkedToSite(sources:SiteRepositorySource[],siteId:string|null) {
 return siteId?sources.find(source=>linksOf(source).some(link=>link.siteId===siteId))?.id??null:null;
}
/**
 * The link a repository's Development panel opens on: the one chosen (or handed over by id), else one
 * of the selected site, and only then the first. A repository with links to several sites must not
 * open another site's link because it happens to be first.
 */
export function preferredLink<T extends {id?:string;siteId:string;slug:string;kind?:ExtensionKind}>(links:T[],{linkId,siteId,target}:{linkId?:string|null;siteId?:string|null;target?:{siteId:string;slug:string;kind:ExtensionKind}|null}={}):T|null {
 if(target)return links.find(link=>link.siteId===target.siteId&&link.slug===target.slug&&linkKind(link)===target.kind)??null;
 return (linkId?links.find(link=>link.id===linkId):undefined)??(siteId?links.find(link=>link.siteId===siteId):undefined)??links[0]??null;
}
export function canDevelopInstalledPlugin(provider:string,kind:string,status:string,slug:string) {
 return (provider==='ddev'||provider==='kubernetes')&&kind==='plugin'&&(status==='active'||status==='inactive')&&slug!=='zoer-connect';
}
/** Local installed plugins, and local installed themes (including the parent of an active child theme). */
export function canDevelopInstalledExtension(provider:string,kind:string,status:string,slug:string) {
 if(kind==='plugin')return canDevelopInstalledPlugin(provider,kind,status,slug);
 return (provider==='ddev'||provider==='kubernetes')&&kind==='theme'&&(status==='active'||status==='inactive'||status==='parent');
}
