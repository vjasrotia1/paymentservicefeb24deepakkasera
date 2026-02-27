package com.scaler.paymentservicefeb24deepakkasera.services;

import com.scaler.paymentservicefeb24deepakkasera.paymentGateways.PaymentGateway;
import com.stripe.exception.StripeException;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;

@Service
//since we are having only 1 payment service here i.e. stripe so we will go with implementation class only
//else ideally we should create an interface if we have options of 2 or more PG say razorpay,stripe etc

public class PaymentService {
    //in payment service what all functionalities should we implement?
private PaymentGateway paymentGateway;
public PaymentService(PaymentGateway paymentGateway) {
        this.paymentGateway = paymentGateway;
}
    public String initiatePayment(Long orderId) throws StripeException {
//assume that we have the order details here, so that we dont have to make call to OrderService
        //make a call to PG(razorpay or stripe) to generate the payment link
        //but we have to create a paymentGateway interface, since our paymentservice class should
        //not directly interact with 3rd party PG
        return paymentGateway.initiatePayment(orderId);
    }

}
