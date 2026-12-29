import { PriceCell as PriceCell_0aadab158ad40d9f738a3753fa24ab8b } from '../../../payload/admin/cells'
import { AvailableCell as AvailableCell_0aadab158ad40d9f738a3753fa24ab8b } from '../../../payload/admin/cells'
import { CloverItemField as CloverItemField_fd379b3463622e06055589a2cc9f58a7 } from '../../../payload/admin/CloverItemField'
import { OrderStatusCell as OrderStatusCell_0aadab158ad40d9f738a3753fa24ab8b } from '../../../payload/admin/cells'
import { CentsCell as CentsCell_0aadab158ad40d9f738a3753fa24ab8b } from '../../../payload/admin/cells'
import { RscEntryLexicalCell as RscEntryLexicalCell_44fe37237e0ebf4470c9990d8cb7b07e } from '@payloadcms/richtext-lexical/rsc'
import { RscEntryLexicalField as RscEntryLexicalField_44fe37237e0ebf4470c9990d8cb7b07e } from '@payloadcms/richtext-lexical/rsc'
import { LexicalDiffComponent as LexicalDiffComponent_44fe37237e0ebf4470c9990d8cb7b07e } from '@payloadcms/richtext-lexical/rsc'
import { InlineToolbarFeatureClient as InlineToolbarFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { FixedToolbarFeatureClient as FixedToolbarFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { OrderedListFeatureClient as OrderedListFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { UnorderedListFeatureClient as UnorderedListFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { LinkFeatureClient as LinkFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { BoldFeatureClient as BoldFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { ItalicFeatureClient as ItalicFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { HeadingFeatureClient as HeadingFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { ParagraphFeatureClient as ParagraphFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { CloverSync as CloverSync_3aa710656649d351e37000202140ba53 } from '../../../payload/admin/CloverSync'
import { ItemLabel as ItemLabel_88f04734d1e44e45a4bc98a818da16d7 } from '../../../payload/admin/CateringLabels'
import { SectionLabel as SectionLabel_88f04734d1e44e45a4bc98a818da16d7 } from '../../../payload/admin/CateringLabels'
import { SeoPreview as SeoPreview_d532a700db0dc8a9cc42b769fe0293d0 } from '../../../payload/admin/SeoPreview'
import { Icon as Icon_8b6b60c766c5071addaf46f9ffe18536 } from '../../../payload/admin/Icon'
import { Logo as Logo_3cd692343be5ea03e13bd9af21cbda1d } from '../../../payload/admin/Logo'
import { Dashboard as Dashboard_fc7b3c28f7af7a7ce2ddde1f00b6dd10 } from '../../../payload/admin/Dashboard'
import { AnalyticsView as AnalyticsView_06efa4b0daac769283ad4e34d7d60560 } from '../../../payload/admin/AnalyticsView'
import { WebOrdersView as WebOrdersView_0b2e6408b6e1004b16f3b7400772ac5f } from '../../../payload/admin/WebOrdersView'
import { CollectionCards as CollectionCards_f9c02e79a4aed9a3924487c0cd4cafb1 } from '@payloadcms/next/rsc'
import { R2ClientUploadHandler as R2ClientUploadHandler_85cc02ed84006fcc91d3aff39dda669d } from '@payloadcms/storage-r2/client'

/** @type import('payload').ImportMap */
export const importMap = {
  "/payload/admin/cells#PriceCell": PriceCell_0aadab158ad40d9f738a3753fa24ab8b,
  "/payload/admin/cells#AvailableCell": AvailableCell_0aadab158ad40d9f738a3753fa24ab8b,
  "/payload/admin/CloverItemField#CloverItemField": CloverItemField_fd379b3463622e06055589a2cc9f58a7,
  "/payload/admin/cells#OrderStatusCell": OrderStatusCell_0aadab158ad40d9f738a3753fa24ab8b,
  "/payload/admin/cells#CentsCell": CentsCell_0aadab158ad40d9f738a3753fa24ab8b,
  "@payloadcms/richtext-lexical/rsc#RscEntryLexicalCell": RscEntryLexicalCell_44fe37237e0ebf4470c9990d8cb7b07e,
  "@payloadcms/richtext-lexical/rsc#RscEntryLexicalField": RscEntryLexicalField_44fe37237e0ebf4470c9990d8cb7b07e,
  "@payloadcms/richtext-lexical/rsc#LexicalDiffComponent": LexicalDiffComponent_44fe37237e0ebf4470c9990d8cb7b07e,
  "@payloadcms/richtext-lexical/client#InlineToolbarFeatureClient": InlineToolbarFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@payloadcms/richtext-lexical/client#FixedToolbarFeatureClient": FixedToolbarFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@payloadcms/richtext-lexical/client#OrderedListFeatureClient": OrderedListFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@payloadcms/richtext-lexical/client#UnorderedListFeatureClient": UnorderedListFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@payloadcms/richtext-lexical/client#LinkFeatureClient": LinkFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@payloadcms/richtext-lexical/client#BoldFeatureClient": BoldFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@payloadcms/richtext-lexical/client#ItalicFeatureClient": ItalicFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@payloadcms/richtext-lexical/client#HeadingFeatureClient": HeadingFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@payloadcms/richtext-lexical/client#ParagraphFeatureClient": ParagraphFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "/payload/admin/CloverSync#CloverSync": CloverSync_3aa710656649d351e37000202140ba53,
  "/payload/admin/CateringLabels#ItemLabel": ItemLabel_88f04734d1e44e45a4bc98a818da16d7,
  "/payload/admin/CateringLabels#SectionLabel": SectionLabel_88f04734d1e44e45a4bc98a818da16d7,
  "/payload/admin/SeoPreview#SeoPreview": SeoPreview_d532a700db0dc8a9cc42b769fe0293d0,
  "/payload/admin/Icon#Icon": Icon_8b6b60c766c5071addaf46f9ffe18536,
  "/payload/admin/Logo#Logo": Logo_3cd692343be5ea03e13bd9af21cbda1d,
  "/payload/admin/Dashboard#Dashboard": Dashboard_fc7b3c28f7af7a7ce2ddde1f00b6dd10,
  "/payload/admin/AnalyticsView#AnalyticsView": AnalyticsView_06efa4b0daac769283ad4e34d7d60560,
  "/payload/admin/WebOrdersView#WebOrdersView": WebOrdersView_0b2e6408b6e1004b16f3b7400772ac5f,
  "@payloadcms/next/rsc#CollectionCards": CollectionCards_f9c02e79a4aed9a3924487c0cd4cafb1,
  "@payloadcms/storage-r2/client#R2ClientUploadHandler": R2ClientUploadHandler_85cc02ed84006fcc91d3aff39dda669d
}
