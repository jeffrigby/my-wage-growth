import { useEffect, useState, type RefObject } from 'react';
import { resize } from 'motion/react';

/** An element's size, kept up to date. Zero until it has been measured. */
export const useSize = (ref: RefObject<Element | null>): { width: number; height: number } => {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => resize(ref.current!, (_, { width, height }) => setSize({ width, height })), [ref]);
  return size;
};
