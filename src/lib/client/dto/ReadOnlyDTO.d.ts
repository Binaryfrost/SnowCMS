import DTO from './DTO';

export default function ReadOnlyDTO<T extends DTO>(obj: T): T;
