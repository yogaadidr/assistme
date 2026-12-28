import { IconBookmarks } from '@tabler/icons-react';
import type { Bookmark, Container, ItemSummary } from '../../../shared/types';
import { api } from '../../api';
import { ContainerList } from '../../sharing/ContainerList';
import type { Tool } from '../registry';
import { Folder, place, SiteLink } from './Folder';

export const bookmarks: Tool = {
  path: place.tool,
  name: 'Bookmarks',
  description: 'Links, organized in folders.',
  icon: IconBookmarks,
  color: 'pink',
  routes: [
    {
      index: true,
      loader: () => api<ItemSummary[]>('GET', place.api),
      element: (
        <ContainerList<Bookmark> title="Bookmarks" place={place} show={(bookmark) => <SiteLink {...bookmark} />} />
      ),
    },
    {
      path: ':id',
      loader: ({ params }) => api<Container<Bookmark>>('GET', `${place.api}/${params.id}`),
      element: <Folder />,
    },
  ],
};
