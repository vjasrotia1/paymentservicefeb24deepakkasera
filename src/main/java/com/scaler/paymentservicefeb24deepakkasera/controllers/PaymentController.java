package com.scaler.paymentservicefeb24deepakkasera.controllers;

import com.scaler.paymentservicefeb24deepakkasera.services.PaymentService;
import com.stripe.exception.StripeException;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
/*
rest controller because we hv to tell spring that whatever java object
the method/s of this class return, convert them into json before sending(serialisation)
it means this is not a normal controller, in this controller we are going to host REST APIs
 */

@RequestMapping("/payments")
/*
there can be multiple controller in a system/codebase, how can u reach out to a particular controller
for that u will hv to give a particular path
that path will be given by @requestMapping

/payments mean that all the APIs which ar present in this controller will be starting from /payments
e.g. localhost:8080/payments
 */
public class PaymentController {

    //in below line i am injecting this dependency via constructor
    PaymentService paymentService;
    public PaymentController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }
/*
what is the functionality here? what will initiatePayment() do here?
client makes a call to order service to create order id
client receives the order id and then makes a call to payment service to generate the payment link
or we can say, client will ask payment service to process payment or initiate the payment
client will pass orderid as request param
payment service will then make a call to order service to get the order details(specially to get the order amount)
after this, payment service will make call to payment gateway to generate and give back payment link
 */
    //generally post mapping is used when u want to create an object in database
    //but here initiatePayment() is calling PG to create and send the payment link
    //we are not actually creating any object in DB, we are just creating a string
    //so technically it can be post as well as get
@PostMapping("/initiate/{orderId}")
    public String initiatePayment(@PathVariable("orderId") Long orderId) throws StripeException {
//return type is string since payment service will return payment link to the client
        //this method should make a call to order service to get order details
    return paymentService.initiatePayment(orderId);
    }

}
