package com.scaler.paymentservicefeb24deepakkasera.paymentGateways;

import com.stripe.Stripe;
import com.stripe.exception.StripeException;
import com.stripe.model.PaymentLink;
import com.stripe.model.Price;
import com.stripe.model.Product;
import com.stripe.param.PaymentLinkCreateParams;
import com.stripe.param.PriceCreateParams;
import com.stripe.param.ProductCreateParams;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Component;

@Component("stripepaymentgateway")
@Primary
public class StripePaymentGateway implements PaymentGateway {
    @Value("${stripe.key}")
    private String apiKey;
    //the value of this attribute should be read from environment variable from application.properties file
    //to read the value from application properties, we used @value annotation
    //stripe.key is same as STRIPE_KEY

    @Override
    public String initiatePayment(Long orderId) throws StripeException {
        Stripe.apiKey=apiKey;


        ProductCreateParams productCreateParams =
                ProductCreateParams.builder().setName("water bottle").build();
        Product product = Product.create(productCreateParams);


        //PriceCreateParams- it means u are creating a Price object and these params
        //are the parameters which we are going to use to create the price
        PriceCreateParams priceCreateParams =
                PriceCreateParams.builder()
                        .setCurrency("INR")
                        .setUnitAmount(5000L)
                        .setProduct(product.getId().toString())
                        .build();
//of what product, user is trying to create order for, we create price params and Price object below
        Price price = Price.create(priceCreateParams);

        /*
        from here onwards, i will make an HTTP call/network call here to the stripe OG Backend
        now since we hv to use 3rd party functionalities we have to install some dependencies
we want to integrate stripe payment gateway into the java code

if on my stripe account, request is coming to my Dashboard, that request should be authenticated
for this purpose, every PG provides u api keys and secret keys
if some one is trying to make a call to my Stripe account but api keys are incorrect, then that request will be automatically rejected
so go to settings-developer-api keys (secret key only not publisher key)

i will use this key for authentication. now from java code,if request will come to my stripe
to generate the payment link, that request should have this API embedded,else request will get rejected
         */

        //below code is taken from https://docs.stripe.com/payment-links/create?lang=java
        //instead of hardcoding the key value(value of below attribute) here below, we should read it from environment variable

/*
while generating the payment link below, we are using the price ID, i.e ID of price object
but in the price object, we already hv infor of what product ordered and what is price of 1 quantity
so we only have to mentoion the quantity
 */
        PaymentLinkCreateParams paymentLinkCreateParams =
                PaymentLinkCreateParams.builder()
                        .addLineItem(
                                PaymentLinkCreateParams.LineItem.builder()
                                        .setPrice(price.getId().toString())
                                        .setQuantity(1L)
                                        .build()
                        )
                        .setAfterCompletion(
                              PaymentLinkCreateParams.AfterCompletion.builder()
                                      .setType(PaymentLinkCreateParams.AfterCompletion.Type.REDIRECT)
                                      //redirect is nothing but callback
                                      .setRedirect(
                                              PaymentLinkCreateParams.AfterCompletion.Redirect.builder()
                                                      .setUrl("https://scaler.com")
                                                      .build()
                                      )
                                      .build()
                        )
                        .build();

        PaymentLink paymentLink = PaymentLink.create(paymentLinkCreateParams);

        /*
        after copy paste, we should first change the secret key here, so go to stripe dashboard
        copy the key and paste here.
        but should we harcode key in code base?? NO
        ideally this value should be read from environment variables
so we go to application.properties and define a environment variable
         */

        return paymentLink.getUrl();

    }
}
