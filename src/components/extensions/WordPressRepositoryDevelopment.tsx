import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Btn } from "@zoer/plugin-ui/controls";
import { Select, selectClass } from "@zoer/plugin-ui/controls";
import { getApiBase, isDemoMode, useResourceSelection } from "@zoer/plugin-ui/workspace";
import { json } from "../../lib/api/_http";
import WordPressDevelopmentPanel from "./WordPressDevelopmentPanel";
import { isBoundTarget, sourcesForPlugin, repositoryForPlugin, repositoryLinkedToSite, type ExtensionKind, type SiteRepositorySource } from "./repositoryPluginSelection";
import ThemeLocalGit from "./ThemeLocalGit";
import type { DevelopmentHandoff } from "./developmentHandoff";
export interface DevelopmentRepository {id:string;name:string;attachedComputers:{id:string;name:string;status:string}[]}
/** An installed local plugin or theme folder (kind defaults to plugin). */
export interface InstalledPluginTarget {siteId:string;slug:string;kind?:ExtensionKind;name?:string;siteName?:string}
const PATHWAY = [
 {title:"Repository",detail:"Create, clone or import the source in Repos."},
 {title:"Build and install locally",detail:"Inspect, build and install it on a local site or local copy."},
 {title:"Edit and update locally",detail:"Edit in Repos; builds run on save. Review, then Update local site."},
 {title:"Push code to live",detail:"Push to live from Overview or Push & pull, choosing code only; live content stays."},
];

/** The plugin development pathway, ending in the guided Push to live (code only). */
function Pathway({current,onPushToLive}:{current:number;onPushToLive?:()=>void}) {
 return <ol className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Development steps">
  {PATHWAY.map((step,index)=><li key={step.title} aria-current={index===current?"step":undefined} className={`min-w-0 border-l-2 py-1 pl-2.5 text-sm ${index===current?"border-accent":"border-border-default"}`}>
   <p className="font-medium text-text-primary"><span className="mr-1.5 text-text-secondary">{index+1}.</span>{step.title}</p>
   <p className="mt-0.5 text-[12px] leading-4 text-text-muted">{step.detail}</p>
   {index===3&&onPushToLive&&<button type="button" className="mt-1.5 min-h-11 text-[13px] text-accent underline sm:min-h-0" onClick={onPushToLive}>Push to live</button>}
  </li>)}
 </ol>;
}

export default function WordPressRepositoryDevelopment({targetPlugin,onPushToLive,handoff=null,onHandoffDone,onOpenLibrary}:{targetPlugin?:InstalledPluginTarget;/** Opens Push to live for the selected local site. */onPushToLive?:()=>void;/** From Use on site in the Extension library: prefills the link form once. */handoff?:DevelopmentHandoff|null;onHandoffDone?:()=>void;onOpenLibrary?:()=>void}={}) {
 const [selectedRepoId,setRepoId]=useResourceSelection<string|null>("repo",null);
 const [linkParam]=useResourceSelection<string|null>("link",null);
 const [localGit,setLocalGit]=useState(false);
 const targetKind:ExtensionKind=targetPlugin?.kind??"plugin";
 // A handoff chooses its repository until another one is picked.
 const repoId=!targetPlugin&&handoff?handoff.repoId:selectedRepoId;
 const [selectedSiteId,setSelectedSiteId]=useResourceSelection<string|null>("site",null);
 const query=useQuery({queryKey:[getApiBase(),"development-repositories"],queryFn:()=>json<{repositories:DevelopmentRepository[]}>("/repository-development"),enabled:!isDemoMode(),refetchInterval:15000});
 const linksSiteId=targetPlugin?.siteId??selectedSiteId;
 const links=useQuery({queryKey:[getApiBase(),"site-repository-development",linksSiteId],queryFn:()=>json<{repositories:SiteRepositorySource[]}>(`/wordpress-manager/sites/${encodeURIComponent(linksSiteId!)}/repository-development`),enabled:!!linksSiteId&&!isDemoMode(),refetchInterval:5000});
 const available=targetPlugin?sourcesForPlugin(links.data?.repositories??[],targetPlugin.siteId,targetPlugin.slug,targetKind):null;
 const repositories=(query.data?.repositories??[]).filter(repo=>!available||available.some(source=>source.id===repo.id));
 const currentId=targetPlugin?repositoryForPlugin(links.data?.repositories??[],targetPlugin.siteId,targetPlugin.slug,repoId,targetKind):repoId??repositoryLinkedToSite(links.data?.repositories??[],selectedSiteId);
 const bound=!!targetPlugin&&isBoundTarget(available??[],targetPlugin.siteId,targetPlugin.slug,targetKind);
 const repo=repositories.find(row=>row.id===currentId);
 return <section className="min-w-0 space-y-4" aria-label="Repository development">
  {!targetPlugin&&<Pathway current={repo?1:0} onPushToLive={onPushToLive}/>}
  <div className="flex flex-wrap items-center gap-3"><Select className={selectClass("compact", "min-w-0 flex-1")} searchable aria-label="Source repository" disabled={bound} value={currentId??""} onChange={event=>{if(handoff)onHandoffDone?.();setRepoId(event.target.value||null);}}><option value="">Choose a repository</option>{repositories.map(row=><option value={row.id} key={row.id}>{row.name}</option>)}</Select><a className="inline-flex min-h-11 items-center text-sm text-accent underline" href="/#/repos">Clone or import in Repos</a></div>
  {targetPlugin&&<p className="break-words text-sm text-text-secondary">Development source for wp-content/{targetKind}s/{targetPlugin.slug} on this local site.{bound?" Unlink the current development source before choosing another repository; installed site code is preserved.":` Choose an unlinked repository to develop this installed ${targetKind}.`}</p>}
  {targetPlugin&&targetKind==="theme"&&!bound&&<div className="min-w-0 space-y-2 rounded-lg border border-border-default p-3 text-sm"><p className="font-medium text-text-heading">No repository yet?</p><p className="text-text-secondary">Start local Git copies this theme's files into a new local repository with an initial commit and links it here. No remote is added and the site is not changed.</p><Btn variant="primary" disabled={isDemoMode()} onClick={()=>setLocalGit(true)}>Start local Git</Btn></div>}
  {localGit&&targetPlugin&&<ThemeLocalGit site={{id:targetPlugin.siteId,name:targetPlugin.siteName??targetPlugin.siteId}} slug={targetPlugin.slug} themeName={targetPlugin.name??targetPlugin.slug} onClose={()=>setLocalGit(false)} onOpenDevelopment={created=>{setLocalGit(false);setRepoId(created.repositoryId);void links.refetch();void query.refetch();}}/>}
  {!targetPlugin&&handoff&&<HandoffSummary handoff={handoff} found={!!repo} onDismiss={onHandoffDone}/>}
  {links.error&&<p role="alert" className="text-sm text-status-error">{String(links.error)}</p>}
  {query.error&&<p role="alert" className="text-sm text-status-error">{String(query.error)}</p>}
  {query.isPending&&!isDemoMode()&&<p role="status">Loading repositories…</p>}
  {repo?<WordPressDevelopmentPanel key={repo.id} repo={repo} requestedSiteId={targetPlugin?.siteId??selectedSiteId} requestedLinkId={targetPlugin?null:handoff?.repoId===repo.id?handoff.linkId??null:linkParam} fixedTarget={targetPlugin?{siteId:targetPlugin.siteId,slug:targetPlugin.slug,kind:targetKind}:undefined} handoff={!targetPlugin&&handoff?.repoId===repo.id?handoff:null} onLinkedSite={setSelectedSiteId}/>:<div className="space-y-2 text-sm text-text-secondary"><p>Create, clone or import a repository in Repos, then choose it here to build a plugin or theme and install it on a local site.</p>{!targetPlugin&&<p>Other ways to start: <strong>Extension library → Use on site</strong> for a saved plugin or theme, or <strong>Plugins &amp; themes → Themes → Development → Start local Git</strong> for an installed local theme without a repository.{onOpenLibrary&&<> <button type="button" className="inline-flex min-h-11 items-center text-accent underline sm:min-h-0" onClick={onOpenLibrary}>Open Extension library</button></>}</p>}</div>}
 </section>;
}

/** What Use on site handed over; the link itself is confirmed in the panel's link form. */
function HandoffSummary({handoff,found,onDismiss}:{handoff:DevelopmentHandoff;found:boolean;onDismiss?:()=>void}) {
 return <div role="status" className="min-w-0 space-y-1 rounded-lg border border-accent p-3 text-sm">
  <p className="font-medium text-text-heading">From the Extension library: {handoff.name??handoff.slug} on {handoff.siteName}</p>
  <p className="break-all text-text-secondary">{handoff.kind==="theme"?"Theme":"Plugin"} · source {handoff.sourceFolder} · installs {handoff.installFolder} → wp-content/{handoff.kind}s/{handoff.slug}{handoff.build?` · build ${handoff.build.command} (fill in under Builds, then save to run)`:""}</p>
  {!found&&<p className="text-text-secondary">Loading {handoff.repoName}… If it does not appear, check it in Repos.</p>}
  {onDismiss&&<button type="button" className="inline-flex min-h-11 items-center text-[13px] text-accent underline sm:min-h-0" onClick={onDismiss}>Dismiss</button>}
 </div>;
}
