import { type ReactNode, useEffect, useState, useRef } from 'react';
import { Text } from '@mantine/core';
import type DTO from '@binaryfrost/snowcms-client/dto/DTO';
import type PaginatedDTO from '@binaryfrost/snowcms-client/dto/PaginatedDTO';
import { get, type DTOClass } from '../util/api';
import GenericSkeleton, { type GenericSkeletonProps } from './GenericSkeleton';

interface CommonProps extends GenericSkeletonProps {
  skeletonComponent?: ReactNode
  sort?: 'asc' | 'desc'
  paginate?: boolean
  search?: string
  query?: Record<string, string>
}

interface BaseDataSource {
  url: string
}

export interface NonPaginatedDataSource extends BaseDataSource {
  dto: DTOClass<DTO>
}

export interface PaginatedDataSource extends BaseDataSource {
  dto: DTOClass<PaginatedDTO>
  listKey: string
}

export type DataSource = NonPaginatedDataSource | PaginatedDataSource;

interface MultipleDataGetterProps<T> extends CommonProps {
  sources: (NonPaginatedDataSource | null)[]
  children: ({ data, setPage }: {
    data: T,
    /** Pagination only applies to the first source */
    setPage: (page: number) => void
  }) => ReactNode
}

interface DataGetterProps<T extends DTO> extends CommonProps {
  url: string
  dto: DTOClass<T>
  children: MultipleDataGetterProps<T>['children']
}

function DataGetter<T extends DTO>(props: DataGetterProps<T>) {
  const { url, dto, children, ...other } = props;
  return (
    <DataGetter.Multiple<[T]> sources={[{ url, dto }]} {...other}>
      {({ data, setPage }) => (
        children({
          data: data[0],
          setPage
        })
      )}
    </DataGetter.Multiple>
  );
}

interface BaseDataGetterProps<T> extends CommonProps {
  data: T
  loading: boolean
  error: boolean
  children: (data: T) => ReactNode
}

function BaseDataGetter<T>({ data, loading, error, ...props }:
  BaseDataGetterProps<T>) {
  // eslint-disable-next-line no-nested-ternary
  return error ? <Text c="red">{error}</Text> : (
    loading ? (
      props.skeletonComponent || (
        <GenericSkeleton skeletonProps={props.skeletonProps} skeletonNum={props.skeletonNum} />
      )
    ) : (
      props.children(data)
    )
  );
}

const stringifyParams = (params) => Object.entries(params)
  .map(([key, value]) => (value ? `${key}=${value}` : null))
  .filter(Boolean)
  .join('&');

function parseResponse(body: any, dto?: DTOClass<any>) {
  return dto ? dto.fromJSON(body) : body;
}

function MultipleDataGetter<T extends any[]>(props: MultipleDataGetterProps<T>) {
  const [data, setData] = useState<T>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const searchRef = useRef(null);

  if (props.search !== searchRef.current) {
    searchRef.current = props.search;

    if (page !== 1) {
      setPage(1);
    }
  }

  const params = {
    page,
    sort: props.sort || 'asc',
    search: props.search,
    ...(props.query || {})
  };

  const stringifiedParams = stringifyParams(params);
  const sources = props.sources.filter(Boolean);

  useEffect(() => {
    setLoading(true);
    Promise.all(sources.map((source, i) => get(
      props.paginate && i === 0 ? `${source.url}?${stringifiedParams}` : source.url
    )))
      .then((resp) => {
        if (resp.some((r) => r.status >= 400)) {
          throw new Error(resp.filter((r) => r.status >= 400)[0].body.error);
        }

        setData(resp.map((r, i) => parseResponse(r.body, sources[i].dto)) as T);
      }).catch((err) => {
        setError(err.message || 'An error occurred');
      }).finally(() => {
        setLoading(false);
      });
  }, [page, props.search]);

  return (
    <BaseDataGetter<T> data={data} loading={loading} error={error} {...props}>
      {(d) => (
        props.children({
          data: d,
          setPage
        })
      )}
    </BaseDataGetter>
  );
}

interface AllPagesDataGetterProps<T> extends CommonProps, PaginatedDataSource {
  children: (data: T[]) => ReactNode
  paginate?: never
}

function AllPagesDataGetter<T>(props: AllPagesDataGetterProps<T>) {
  const [data, setData] = useState<T[]>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  async function getPaginatedRecords(route: string, page: number) {
    const stringifiedParams = stringifyParams({
      page,
      sort: props.sort || 'asc',
      search: props.search,
      limit: 100,
      ...(props.query || {})
    });

    const resp = await get(`${route}?${stringifiedParams}`);
    if (resp.status >= 400) {
      throw new Error(resp.body.error || 'An error occurred');
    }

    return props.dto.fromJSON(resp.body);
  }

  async function getAllPaginatedRecords(route: string): Promise<T[]> {
    const first = await getPaginatedRecords(route, 1);
    const pages: ReturnType<typeof getPaginatedRecords>[] = [Promise.resolve(first)];

    if (first._metadata.pages > 1) {
      for (let i = 2; i <= first._metadata.pages; i++) {
        pages.push(getPaginatedRecords(route, i));
      }
    }

    return (await Promise.all(pages)).flatMap((e) => (e as any)[props.listKey]);
  }

  useEffect(() => {
    getAllPaginatedRecords(props.url)
      .then((d) => setData(d))
      .catch((err) => {
        setError(err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  return (
    <BaseDataGetter<T[]> data={data} loading={loading} error={error} {...props}>
      {(d) => (
        props.children(d)
      )}
    </BaseDataGetter>
  );
}

DataGetter.Multiple = MultipleDataGetter;
DataGetter.AllPages = AllPagesDataGetter;
export default DataGetter;
