import {test,expect} from 'bun:test';
import {sourcesForPlugin,repositoryForPlugin,repositoryLinkedToSite,canDevelopInstalledPlugin,canDevelopInstalledExtension,sourceForInstalled,preferredLink,isBoundTarget,linkSaveRequest} from './repositoryPluginSelection';
const sources=[{id:'campus',name:'Campus',linked:true,link:{repoId:'campus',siteId:'local-a',slug:'campus-manager',folder:'dist/campus-manager'}},{id:'other',name:'Other',linked:false,link:{repoId:'other',siteId:'local-b',slug:'campus-manager',folder:'.'}},{id:'empty',name:'Empty',linked:false,link:null}];
test('installed-plugin context selects its exact link and excludes other-site/other-plugin links',()=>{
 expect(repositoryForPlugin(sources,'local-a','campus-manager','empty')).toBe('campus');
 expect(sourcesForPlugin(sources,'local-a','campus-manager').map(s=>s.id)).toEqual(['campus','empty']);
 // campus links another folder of this site, so it can add this plugin when chosen.
 expect(repositoryForPlugin(sources,'local-a','another-plugin','campus')).toBe('campus');
 expect(repositoryForPlugin(sources,'local-a','another-plugin','other')).toBeNull();
 expect(repositoryForPlugin(sources,'local-a','another-plugin','empty')).toBe('empty');
 expect(repositoryForPlugin(sources,'local-b','campus-manager','campus')).toBe('other');
 expect(repositoryForPlugin([], 'local-a','campus-manager','campus')).toBeNull();
});
test('several links: a theme link on the same site does not claim the plugin folder of the same name',()=>{
 const many=[{id:'theme-and-plugin',name:'Acme',linked:true,link:null,links:[{repoId:'theme-and-plugin',siteId:'local-a',slug:'acme',folder:'theme',kind:'theme' as const},{repoId:'theme-and-plugin',siteId:'local-a',slug:'acme-blocks',folder:'plugin'}]},{id:'split',name:'Split',linked:false,link:null,links:[{repoId:'split',siteId:'local-a',slug:'x',folder:'.'},{repoId:'split',siteId:'local-b',slug:'y',folder:'.'}]}];
 expect(sourcesForPlugin(many,'local-a','acme-blocks').map(s=>s.id)).toEqual(['theme-and-plugin']);
 expect(repositoryForPlugin(many,'local-a','acme-blocks',null)).toBe('theme-and-plugin');
 expect(repositoryForPlugin(many,'local-a','acme',null)).toBeNull();
 expect(repositoryLinkedToSite(many,'local-b')).toBe('split');
});
test('development applies to ordinary local plugins only',()=>{
 expect(canDevelopInstalledPlugin('ddev','plugin','active','campus-manager')).toBe(true);
 expect(canDevelopInstalledPlugin('ddev','plugin','inactive','campus-manager')).toBe(true);
 expect(canDevelopInstalledPlugin('kubernetes','plugin','active','campus-manager')).toBe(true);
 for(const [provider,kind,status,slug] of [['hostinger','plugin','active','campus-manager'],['zoer-connect','plugin','active','campus-manager'],['ddev','theme','active','campus-manager'],['ddev','plugin','must-use','campus-manager'],['ddev','plugin','dropin','campus-manager'],['ddev','plugin','active','zoer-connect']])expect(canDevelopInstalledPlugin(provider!,kind!,status!,slug!)).toBe(false);
});
test('a linked local site opens on its repository',()=>{
 expect(repositoryLinkedToSite(sources,'local-a')).toBe('campus');
 expect(repositoryLinkedToSite(sources,'local-b')).toBe('other');
 expect(repositoryLinkedToSite(sources,'local-c')).toBeNull();
 expect(repositoryLinkedToSite(sources,null)).toBeNull();
});
test('themes: installed local themes can be developed, and theme links never claim the plugin of the same name',()=>{
 expect(canDevelopInstalledExtension('ddev','theme','active','acme')).toBe(true);
 expect(canDevelopInstalledExtension('kubernetes','theme','parent','acme-parent')).toBe(true);
 expect(canDevelopInstalledExtension('ddev','plugin','active','campus-manager')).toBe(true);
 for(const [provider,kind,status,slug] of [['hostinger','theme','active','acme'],['zoer-connect','theme','inactive','acme'],['playground','theme','active','acme'],['ddev','theme','broken','acme'],['ddev','plugin','active','zoer-connect']])expect(canDevelopInstalledExtension(provider!,kind!,status!,slug!)).toBe(false);
 const many=[{id:'acme',name:'Acme',linked:true,link:null,links:[{repoId:'acme',siteId:'local-a',slug:'acme',folder:'theme',kind:'theme' as const,id:'l-theme'},{repoId:'acme',siteId:'local-a',slug:'acme',folder:'plugin',id:'l-plugin'}]}];
 expect(repositoryForPlugin(many,'local-a','acme',null,'theme')).toBe('acme');
 expect(sourceForInstalled(many,'local-a','acme','theme')?.link.id).toBe('l-theme');
 expect(sourceForInstalled(many,'local-a','acme','plugin')?.link.id).toBe('l-plugin');
 expect(sourceForInstalled(many,'local-b','acme','theme')).toBeNull();
});
test('multi-link repositories open the requested link or the selected site, never another site first',()=>{
 const links=[{id:'b',siteId:'site-b',slug:'x',folder:'.'},{id:'a-theme',siteId:'site-a',slug:'y',folder:'theme',kind:'theme' as const},{id:'a-plugin',siteId:'site-a',slug:'y',folder:'plugin'}];
 expect(preferredLink(links,{siteId:'site-a'})?.id).toBe('a-theme');
 expect(preferredLink(links,{linkId:'a-plugin',siteId:'site-b'})?.id).toBe('a-plugin');
 expect(preferredLink(links,{linkId:'missing',siteId:'site-b'})?.id).toBe('b');
 expect(preferredLink(links,{})?.id).toBe('b');
 expect(preferredLink(links,{target:{siteId:'site-a',slug:'y',kind:'plugin'}})?.id).toBe('a-plugin');
 expect(preferredLink(links,{target:{siteId:'site-a',slug:'y',kind:'theme'}})?.id).toBe('a-theme');
 expect(preferredLink(links,{target:{siteId:'site-c',slug:'y',kind:'theme'}})).toBeNull();
});
test('a repository linked on several sites stays available for its exact site folder only',()=>{
 const multi=[{id:'shared',name:'Shared',linked:true,link:null,links:[{repoId:'shared',siteId:'site-b',slug:'maple',folder:'.',kind:'theme' as const,id:'l-b'},{repoId:'shared',siteId:'site-a',slug:'maple',folder:'.',kind:'theme' as const,id:'l-a'}]},{id:'elsewhere',name:'Elsewhere',linked:true,link:null,links:[{repoId:'elsewhere',siteId:'site-a',slug:'birch',folder:'.',kind:'theme' as const,id:'e-a'},{repoId:'elsewhere',siteId:'site-b',slug:'maple',folder:'.',kind:'theme' as const,id:'e-b'}]},{id:'free',name:'Free',linked:false,link:null,links:[]}];
 expect(sourcesForPlugin(multi,'site-a','maple','theme').map(s=>s.id)).toEqual(['shared','free']);
 expect(repositoryForPlugin(multi,'site-a','maple',null,'theme')).toBe('shared');
 expect(repositoryForPlugin(multi,'site-a','maple','elsewhere','theme')).toBe('shared');
 expect(isBoundTarget(sourcesForPlugin(multi,'site-a','maple','theme'),'site-a','maple','theme')).toBe(true);
 expect(preferredLink(multi[0]!.links,{target:{siteId:'site-a',slug:'maple',kind:'theme'}})?.id).toBe('l-a');
 // Same folder name but another kind, or another slug: unrelated cross-site repositories stay out.
 expect(sourcesForPlugin(multi,'site-a','maple','plugin').map(s=>s.id)).toEqual(['free']);
 expect(sourcesForPlugin(multi,'site-a','oak','theme').map(s=>s.id)).toEqual(['free']);
 expect(isBoundTarget(sourcesForPlugin(multi,'site-a','oak','theme'),'site-a','oak','theme')).toBe(false);
});
test('new links are always added; edits name their exact link',()=>{
 expect(linkSaveRequest(null,false,0)).toEqual({method:'POST',path:'/links'});
 expect(linkSaveRequest(null,false,2)).toEqual({method:'POST',path:'/links'});
 expect(linkSaveRequest({id:'l-a'},true,2)).toEqual({method:'POST',path:'/links'});
 expect(linkSaveRequest({id:'l-a'},false,2)).toEqual({method:'PUT',path:'',body:{linkId:'l-a'}});
 expect(linkSaveRequest({},false,1)).toEqual({method:'PUT',path:'',body:{}});
 expect(linkSaveRequest({},false,2)).toHaveProperty('error');
});
