import type { ChangeEvent, Dispatch, SetStateAction, SyntheticEvent } from "react";
import type { AlbumFormState, AllMetadata } from "./album";

export interface ModaleProps {
  submitNewAlbum: (e: SyntheticEvent<HTMLFormElement>) => void | Promise<void>;
  album: AlbumFormState;
  changeDataAlbum: (
    e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Le setter est partagé entre les états de formulaire de Catalog et MyCollection.
  setAlbum?: Dispatch<SetStateAction<any>>;
  allMetadata: AllMetadata | null;
  setModaleAddNewAlbum: Dispatch<SetStateAction<boolean>>;
  addAlbumToCollection: boolean;
  setAddAlbumToCollection: Dispatch<SetStateAction<boolean>>;
  isCollectionContext?: boolean;
}