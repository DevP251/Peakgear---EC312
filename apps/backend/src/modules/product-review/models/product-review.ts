import { model } from "@medusajs/framework/utils"

const ProductReview = model
  .define("product_review", {
    id: model.id().primaryKey(),
    product_id: model.text(),
    customer_id: model.text(),
    customer_name: model.text().nullable(),
    order_id: model.text(),
    rating: model.number(),
    content: model.text().nullable(),
  })
  .indexes([
    {
      on: ["customer_id", "product_id"],
      unique: true,
    },
    {
      on: ["product_id"],
    },
  ])

export default ProductReview
