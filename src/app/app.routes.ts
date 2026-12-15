import { Routes } from '@angular/router';
import { capabilityLink } from './data/service-links';

const suffix = ' | Houston Electron Microscopy';

export const routes: Routes = [
  { path: 'admin/db', title: 'Accounts & database' + suffix, loadComponent: () => import('./pages/admin/database').then(m => m.DatabasePage) },
  { path: 'admin', title: 'Administration' + suffix, loadComponent: () => import('./pages/admin/admin').then(m => m.AdminPage) },
  { path: 'shop', redirectTo: 'capabilities', pathMatch: 'full' },
  { path: 'portal', title: 'Client Portal' + suffix, loadComponent: () => import('./pages/portal/portal').then(m => m.PortalPage) },
  {
    path: '',
    title: 'Houston Electron Microscopy | SEM/EDS & Micro FT-IR Materials Analysis',
    loadComponent: () => import('./pages/home/home').then((m) => m.HomePage),
  },
  {
    path: 'about',
    title: 'About' + suffix,
    loadComponent: () => import('./pages/about/about').then((m) => m.AboutPage),
  },
  {
    path: 'sem-edx',
    title: 'SEM/EDX Analysis' + suffix,
    loadComponent: () => import('./pages/sem-edx/sem-edx').then((m) => m.SemEdxPage),
  },
  {
    path: 'micro-ftir',
    title: 'Micro FT-IR Analysis' + suffix,
    loadComponent: () => import('./pages/micro-ftir/micro-ftir').then((m) => m.MicroFtirPage),
  },
  // The Services catalog is replaced by Capabilities: old links land on the matching capability.
  { path: 'services', redirectTo: 'capabilities', pathMatch: 'full' },
  { path: 'services/:slug/order', title: 'Order laboratory service' + suffix, loadComponent: () => import('./pages/service-order/service-order').then(m => m.ServiceOrderPage) },
  { path: 'services/:slug', redirectTo: ({ params }) => capabilityLink(params['slug']) },
  {
    path: 'capabilities',
    title: 'Capabilities' + suffix,
    loadComponent: () => import('./pages/capabilities/capabilities').then((m) => m.CapabilitiesPage),
  },
  { path: 'capabilities/fib-sem', redirectTo: 'capabilities/tem-hrtem', pathMatch: 'full' },
  { path: 'capabilities/stem', redirectTo: 'capabilities/tem-hrtem', pathMatch: 'full' },
  {
    path: 'capabilities/:slug',
    loadComponent: () => import('./pages/capabilities/capability-detail').then((m) => m.CapabilityDetailPage),
  },
  { path: 'outreach', title: 'Outreach' + suffix, loadComponent: () => import('./pages/outreach/outreach').then((m) => m.OutreachPage) },
  {
    path: 'industries',
    title: 'Industries' + suffix,
    loadComponent: () => import('./pages/industries/industries').then((m) => m.IndustriesPage),
  },
  { path: 'galleries', redirectTo: 'industries', pathMatch: 'full' },
  {
    path: 'project-submission',
    title: 'How to send your project' + suffix,
    loadComponent: () => import('./pages/project-submission/project-submission').then((m) => m.ProjectSubmissionPage),
  },
  { path: 'sample-submission', redirectTo: 'project-submission', pathMatch: 'full' },
  { path: 'feedback', title: 'Feedback' + suffix, loadComponent: () => import('./pages/feedback/feedback').then(m => m.FeedbackPage) },
  {
    path: 'contact',
    title: 'Contact' + suffix,
    loadComponent: () => import('./pages/contact/contact').then((m) => m.ContactPage),
  },
  {
    path: '**',
    title: 'Page not found' + suffix,
    loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFoundPage),
  },
];
