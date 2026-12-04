import { publicListingIds } from "@/lib/profile-privacy-server";
import {placeReadFields} from "@/lib/places/catalog";
import {placeDisplay} from "@/lib/places/core";
import JsonLd from "@/components/JsonLd";
import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import {getLocale, getTranslations} from "next-intl/server";
import { db } from "@/lib/db";
import { canEditListing } from "@/lib/listing-access";
import {getServiceListingProvider} from "@/lib/managed-services-server";
import type { Metadata } from "next";
import TiereDetail from "@/components/TiereDetail";

async function getAnimal(slug: string, viewerId: string | null = null, preview = false) {
  const locale=await getLocale();
  if (!/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(slug)) return null;
  const {data,error} = await db.from("listings")
    .select("place_country_code,place_region_id,place_city_id,place_city_name,place_region_name,place_status,id,user_id,company_id,responsible_person,type,title,category,city,price,image_url,description,metadata,extra_images,published")
    .eq("id",slug).eq("type","animal").maybeSingle();
  if (error) throw new Error("Animal portfolio could not be loaded");
  if (!data) return null;
  const canEdit = viewerId ? await canEditListing(viewerId,data) : false;
  const isPublic = (await publicListingIds([data.id])).has(data.id);
  if (!isPublic && !(preview && canEdit)) return null;
  const provider = await getServiceListingProvider(data,viewerId??null);
  const meta = (data.metadata ?? {}) as Record<string,unknown>;
  return { id:data.id,title:data.title,category:data.category ?? "",location:placeDisplay(placeReadFields(data.city??"",data,locale),data.city??"",locale),dailyRate:data.price ?? 0,image:data.image_url ?? "",
    trainingLevel:typeof meta.training_level === "string" ? meta.training_level : null,handlerIncluded:meta.handler_included === true,
    count:String(meta.count ?? "1"),specialSkills:typeof meta.special_skills === "string" ? meta.special_skills : null,delivery:meta.delivery === true,
    focalPoint:meta.focal_point as {x:number;y:number}|null,description:data.description ?? "",extra_images:data.extra_images ?? [],
    serviceScope:provider.service?.id,ownerId:provider.contactUserId ?? undefined,ownerName:provider.name,ownerAvatar:provider.imageUrl,ownerHref:provider.href,canEdit,privatePreview:!isPublic };
}
export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata> {
  const { slug } = await params;
  const animal = await getAnimal(slug);
  if (!animal) return {robots:{index:false,follow:false}};
  const t = await getTranslations("FilmAnimals");
  return {alternates:{canonical:`https://www.cinegenius.co/tiere/${encodeURIComponent(slug)}`},title:animal.title,description:animal.description?.slice(0,155) || t("description"),openGraph:{title:animal.title,description:t("description")}};
}
export default async function AnimalDetailPage({params,searchParams}:{params:Promise<{slug:string}>;searchParams:Promise<{preview?:string}>}) {
  const {userId} = await auth();
  const animal = await getAnimal((await params).slug,userId,(await searchParams).preview === "1");
  if (!animal) notFound();
  return <>{!animal.privatePreview && <JsonLd data={{"@context":"https://schema.org","@type":"CreativeWork",name:animal.title,description:animal.description,image:animal.image || undefined}} />}<TiereDetail animal={animal} /></>;
}
