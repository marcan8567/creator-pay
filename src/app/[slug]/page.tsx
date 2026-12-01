import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PayPanel } from "@/components/PayPanel";
import { addressUrl } from "@/config/chain";
import { findCreator } from "@/config/creators";
import { parseReceiveToken } from "@/config/sodax";
import { shortAddress, toAddress } from "@/lib/links";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ name?: string; bio?: string; receive?: string }>;
};

/** A page is either a registered slug (/anna) or a raw address (/0xabc…?name=Anna). */
async function resolve({ params, searchParams }: Props) {
  const { slug } = await params;
  const sp = await searchParams;
  const creator = findCreator(slug);
  if (creator) return { ...creator, receive: parseReceiveToken(creator.receive) };

  const address = toAddress(slug);
  if (!address) return null;
  return {
    address,
    name: sp.name?.slice(0, 60) || shortAddress(address),
    bio: sp.bio?.slice(0, 200),
    receive: parseReceiveToken(sp.receive),
  };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const c = await resolve(props);
  return { title: c ? `Support ${c.name} | CreatorPay` : "Not found" };
}

export default async function CreatorPage(props: Props) {
  const creator = await resolve(props);
  if (!creator) notFound();

  return (
    <div className="stack-lg">
      <section className="hero center">
        <div className="avatar">{creator.name.slice(0, 1).toUpperCase()}</div>
        <h1>{creator.name}</h1>
        {creator.bio && <p className="muted">{creator.bio}</p>}
        <a className="small muted" href={addressUrl(creator.address)} target="_blank" rel="noreferrer">
          Pays to {shortAddress(creator.address)} ↗
        </a>
      </section>
      <PayPanel to={creator.address} name={creator.name} receive={creator.receive} />
    </div>
  );
}
